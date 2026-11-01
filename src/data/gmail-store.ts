// Which Google account is connected for Gmail import, and when it last synced.
// Tokens live with the Google SDK, not here.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { fetchBankEmails, GmailAuthError, type BankEmail } from '@/lib/gmail/api';
import { connectGmail, disconnectGmail, gmailAccessToken } from '@/lib/google-auth';

const KEY = 'finlio.gmail.v1';

type Gmail = {
  ready: boolean;
  email: string | null;
  /** ISO time of the last successful sync; the next one starts here. */
  lastSync: string | null;
};

const empty: Gmail = { ready: false, email: null, lastSync: null };
let snapshot: Gmail = empty;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: Partial<Gmail>) {
  snapshot = { ...snapshot, ready: true, ...next };
  listeners.forEach((l) => l());
}

function save() {
  const { email, lastSync } = snapshot;
  return AsyncStorage.setItem(KEY, JSON.stringify({ email, lastSync }));
}

function load() {
  loading ??= (async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      publish(raw ? (JSON.parse(raw) as Omit<Gmail, 'ready'>) : {});
    } catch {
      publish({});
    }
  })();
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

export function useGmail(): Gmail {
  return useSyncExternalStore(subscribe, () => snapshot, () => empty);
}

/** Signs in with Google. Resolves false if the user cancelled or declined Gmail access. */
export async function linkGmail(): Promise<boolean> {
  await load();
  const email = await connectGmail();
  if (!email) return false;
  publish({ email, lastSync: null });
  await save();
  return true;
}

export async function unlinkGmail(): Promise<void> {
  await load();
  try {
    await disconnectGmail();
  } finally {
    publish({ email: null, lastSync: null });
    await save();
  }
}

/**
 * Fetches bank alerts received since the last sync. If Google no longer
 * accepts the session, the account is unlinked so the user can reconnect.
 * Pass `startedAt` to markGmailSynced once the user has reviewed them.
 */
export async function syncGmail(): Promise<{ emails: BankEmail[]; startedAt: string }> {
  await load();
  const startedAt = new Date().toISOString();
  const token = await gmailAccessToken();
  if (!token) {
    publish({ email: null, lastSync: null });
    await save();
    throw new GmailAuthError('Signed out');
  }
  try {
    const emails = await fetchBankEmails(token, snapshot.lastSync ? new Date(snapshot.lastSync) : null);
    return { emails, startedAt };
  } catch (error) {
    if (error instanceof GmailAuthError) {
      publish({ email: null, lastSync: null });
      await save();
    }
    throw error;
  }
}

/** Next sync starts here; called after the review, so a cancelled one is offered again. */
export async function markGmailSynced(startedAt: string): Promise<void> {
  await load();
  if (!snapshot.email) return;
  publish({ lastSync: startedAt });
  await save();
}
