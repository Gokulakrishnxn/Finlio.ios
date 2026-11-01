// Shares split bills through Supabase while the user is signed in. The device
// stays usable offline: changes queue in the split store's outbox, and each
// sync uploads them, then downloads every bill the user is on. Supabase
// Realtime tells the app when a friend changes a shared bill.
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { profileName } from '@/data/account-store';
import { currentUserId, onUserChange } from '@/data/auth-store';
import {
  applyCloud,
  claimLocalBills,
  markPushed,
  onSplitChange,
  pendingChanges,
} from '@/data/split-store';
import { cloudConfigured, getSupabase } from '@/lib/supabase';
import { TABLES, type Change, type CloudData } from '@/lib/sync';

export type SyncState = {
  status: 'off' | 'syncing' | 'synced' | 'error';
  /** When the last sync finished. */
  at?: string;
  error?: string;
};

/** Wait for a pause in editing before uploading. */
const DEBOUNCE_MS = 1500;
/** Upsert keys, matching each table's primary key. */
const CONFLICT: Record<Change['table'], string> = {
  bills: 'id',
  bill_members: 'bill_id,id',
  bill_expenses: 'bill_id,id',
  bill_settlements: 'bill_id,id',
};

let state: SyncState = { status: 'off' };
const listeners = new Set<() => void>();
let running: Promise<void> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let channel: RealtimeChannel | null = null;
/** The user whose profile was saved this session. */
let preparedFor: string | undefined;

function publish(next: SyncState) {
  state = next;
  listeners.forEach((l) => l());
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

/** Errors that retrying won't fix: not allowed (row-level security), or a broken rule. */
const isRefusal = (error: { code?: string }) =>
  error.code === '42501' || error.code?.startsWith('23') === true;

/**
 * Whether a refused change should be dropped. The user's own bill is kept and
 * the error shown, since dropping it would lose the bill; anything else, such
 * as a change queued by another account on this device, can't ever upload.
 */
function shouldDrop(change: Change, error: { code?: string }, userId: string) {
  if (!isRefusal(error)) return false;
  return change.table !== 'bills' || change.row.owner_id !== userId;
}

async function push(supabase: SupabaseClient, userId: string) {
  const changes = await pendingChanges();
  for (const table of TABLES) {
    const batch = changes.filter((c) => c.table === table);
    if (!batch.length) continue;
    // Leaves out columns a row doesn't send, such as who added it, so the database fills them.
    const upsert = (rows: Change['row'][]) =>
      supabase.from(table).upsert(rows as Record<string, unknown>[], {
        onConflict: CONFLICT[table],
        defaultToNull: false,
      });
    const { error } = await upsert(batch.map((c) => c.row));
    if (!error) {
      await markPushed(batch);
      continue;
    }
    if (!isRefusal(error)) throw error;
    // One bad row fails the batch: send them one by one and drop the refused ones.
    for (const change of batch) {
      const single = await upsert([change.row]);
      if (single.error && !shouldDrop(change, single.error, userId)) throw single.error;
      await markPushed([change]);
    }
  }
}

async function pull(supabase: SupabaseClient): Promise<CloudData> {
  // Row-level security returns only the bills the user is on.
  const [bills, members, expenses, settlements] = await Promise.all(
    TABLES.map((table) => supabase.from(table).select('*').is('deleted_at', null)),
  );
  for (const result of [bills, members, expenses, settlements]) {
    if (result.error) throw result.error;
  }
  return {
    bills: bills.data ?? [],
    members: members.data ?? [],
    expenses: expenses.data ?? [],
    settlements: settlements.data ?? [],
  };
}

/** Once per sign-in: saves the user's name for friends to see. */
async function prepare(supabase: SupabaseClient, userId: string) {
  if (preparedFor === userId) return;
  const name = (await profileName()).trim();
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: userId, name: name || null, updated_at: new Date().toISOString() });
  if (error) throw error;
  preparedFor = userId;
}

async function syncOnce(userId: string) {
  const supabase = await getSupabase();
  if (!supabase) return;
  await prepare(supabase, userId);
  // Bills made on this device while signed out (or in another tab) join the account.
  await claimLocalBills(userId);
  await push(supabase, userId);
  const cloud = await pull(supabase);
  // Signed out or switched account while this ran.
  if (currentUserId() !== userId) return;
  await applyCloud(cloud, userId);
}

/** Syncs now, or once more after the sync already running. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      const userId = currentUserId();
      if (!userId) {
        publish({ status: 'off' });
        return;
      }
      publish({ ...state, status: 'syncing', error: undefined });
      try {
        await syncOnce(userId);
        publish({ status: 'synced', at: new Date().toISOString() });
      } catch (e) {
        const message =
          e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
        publish({ ...state, status: 'error', error: message || 'Sync failed.' });
        return;
      }
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

function scheduleSync() {
  if (!currentUserId()) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, DEBOUNCE_MS);
}

/** Listens for friends' changes to shared bills. Realtime only sends rows the user may see. */
async function listen(userId: string | undefined) {
  const supabase = await getSupabase();
  if (!supabase) return;
  if (channel) {
    void supabase.removeChannel(channel);
    channel = null;
  }
  if (!userId) return;
  channel = TABLES.reduce(
    (ch, table) => ch.on('postgres_changes', { event: '*', schema: 'public', table }, scheduleSync),
    supabase.channel(`bills:${userId}`),
  ).subscribe();
}

/** Starts syncing in the background. Safe to call more than once. */
export function startCloudSync() {
  if (started || !cloudConfigured || typeof window === 'undefined') return;
  started = true;
  onUserChange((userId) => {
    void listen(userId);
    if (userId) void syncNow();
    else publish({ status: 'off' });
  });
  onSplitChange(scheduleSync);
  // Catch up after the app was in the background.
  AppState.addEventListener('change', (next) => {
    if (next === 'active' && currentUserId()) void syncNow();
  });
}
