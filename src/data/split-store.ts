// On-device store for split bills. Bills save here first and work offline.
// When the user is signed in, every change is also queued as a row in an
// outbox, which data/cloud-sync.ts uploads to Supabase; the bills shown are
// then rebuilt from the cloud with anything still queued laid on top, so
// friends on the same bill see each other's expenses and payments.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { currentUserId } from '@/data/auth-store';
import {
  cleanName,
  memberColors,
  uniquePeople,
  type ExpenseKind,
  type GroupKind,
  type Member,
  type PaymentMethod,
  type Settlement,
  type Share,
  type SplitExpense,
  type SplitGroup,
  type SplitPerson,
} from '@/lib/split';
import {
  billRow,
  buildGroups,
  expenseRow,
  groupChanges,
  memberRow,
  queueChanges,
  settlementRow,
  type Change,
  type CloudData,
} from '@/lib/sync';

const KEY = 'finlio.split.v1';
/** Row changes not yet uploaded. */
const OUTBOX_KEY = 'finlio.split.outbox.v1';

type Snapshot = { ready: boolean; groups: SplitGroup[] };

const empty: Snapshot = { ready: false, groups: [] };
let snapshot: Snapshot = empty;
let outbox: Change[] = [];
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const changeListeners = new Set<() => void>();

/** Ids are made on the device so bills created offline keep them in the cloud. */
const newId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;

function publish(groups: SplitGroup[]) {
  snapshot = { ready: true, groups };
  listeners.forEach((l) => l());
}

async function save() {
  await AsyncStorage.multiSet([
    [KEY, JSON.stringify(snapshot.groups)],
    [OUTBOX_KEY, JSON.stringify(outbox)],
  ]);
}

function load() {
  loading ??= (async () => {
    try {
      const [[, raw], [, rawOutbox]] = await AsyncStorage.multiGet([KEY, OUTBOX_KEY]);
      if (rawOutbox) outbox = JSON.parse(rawOutbox) as Change[];
      publish(raw ? (JSON.parse(raw) as SplitGroup[]) : []);
    } catch {
      publish([]);
    }
  })();
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

export function useSplit(): Snapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => empty,
  );
}

export function useSplitGroup(id: string | undefined) {
  const { ready, groups } = useSplit();
  return { ready, group: groups.find((g) => g.id === id) };
}

/** Saves the bills, queues the row changes of bills in the cloud, and asks for a sync. */
async function commit(groups: SplitGroup[], changes: Change[] = []) {
  publish(groups);
  if (changes.length) outbox = queueChanges(outbox, changes);
  await save();
  if (changes.length) changeListeners.forEach((l) => l());
}

/** Changes one bill. `rows` lists the rows that changed, for bills in the cloud. */
async function updateGroup(
  id: string,
  change: (group: SplitGroup) => SplitGroup,
  rows: (group: SplitGroup, now: string) => Change[],
) {
  await load();
  const now = new Date().toISOString();
  const old = snapshot.groups.find((g) => g.id === id);
  if (!old) return;
  const group = { ...change(old), updatedAt: now };
  await commit(
    snapshot.groups.map((g) => (g.id === id ? group : g)),
    group.ownerId ? rows(group, now) : [],
  );
}

/** Creates a group with the user plus the named friends. Returns its id. */
export async function createGroup(input: {
  name: string;
  kind: GroupKind;
  purpose?: string;
  myName: string;
  friends: SplitPerson[];
}): Promise<string> {
  await load();
  const userId = currentUserId();
  const mine = cleanName(input.myName) || 'You';
  const friends = uniquePeople([mine, 'You'], input.friends);
  const members: Member[] = [
    {
      id: newId(),
      name: mine,
      color: memberColors[0],
      me: true,
      ...(userId ? { userId } : {}),
    },
    ...friends.map((friend, i) => ({
      id: newId(),
      name: friend.name,
      color: memberColors[(i + 1) % memberColors.length],
      ...(friend.phone ? { phone: friend.phone } : {}),
      ...(friend.invitedAt ? { invitedAt: friend.invitedAt } : {}),
    })),
  ];
  const now = new Date().toISOString();
  const group: SplitGroup = {
    id: newId(),
    name: cleanName(input.name),
    kind: input.kind,
    ...(cleanName(input.purpose ?? '') ? { purpose: cleanName(input.purpose ?? '') } : {}),
    members,
    expenses: [],
    settlements: [],
    createdAt: now,
    updatedAt: now,
    ...(userId ? { ownerId: userId } : {}),
  };
  await commit([group, ...snapshot.groups], userId ? groupChanges(group, userId, now) : []);
  return group.id;
}

/** Deletes the bill for everyone on it. Only its owner can. */
export async function deleteGroup(id: string): Promise<void> {
  await load();
  const group = snapshot.groups.find((g) => g.id === id);
  if (!group) return;
  const now = new Date().toISOString();
  const changes: Change[] = group.ownerId
    ? [{ table: 'bills', row: { ...billRow(group, group.ownerId, now), deleted_at: now } }]
    : [];
  await commit(
    snapshot.groups.filter((g) => g.id !== id),
    changes,
  );
}

export async function addMembers(groupId: string, people: SplitPerson[]): Promise<void> {
  let added: Member[] = [];
  await updateGroup(
    groupId,
    (g) => {
      const fresh = uniquePeople(
        g.members.map((m) => m.name),
        people,
      );
      added = fresh.map((person, i) => ({
        id: newId(),
        name: person.name,
        color: memberColors[(g.members.length + i) % memberColors.length],
        ...(person.phone ? { phone: person.phone } : {}),
      }));
      return { ...g, members: [...g.members, ...added] };
    },
    (g, now) =>
      added.map((m) => ({ table: 'bill_members', row: memberRow(g.id, m, undefined, now) })),
  );
}

/** Records that an invite was shared for these members. Does not contact them. */
export async function markInvited(groupId: string, memberIds: string[]): Promise<void> {
  const now = new Date().toISOString();
  const ids = new Set(memberIds);
  const invited = (m: Member) => ids.has(m.id) && !m.me;
  await updateGroup(
    groupId,
    (g) => ({
      ...g,
      members: g.members.map((m) => (invited(m) ? { ...m, invitedAt: now } : m)),
    }),
    (g, at) =>
      g.members
        .filter(invited)
        .map((m) => ({ table: 'bill_members', row: memberRow(g.id, m, undefined, at) })),
  );
}

export async function addSplitExpense(
  groupId: string,
  input: { title: string; kind: ExpenseKind; amount: number; paidBy: string; shares: Share[] },
): Promise<void> {
  const userId = currentUserId();
  const expense: SplitExpense = {
    ...input,
    id: newId(),
    date: new Date().toISOString(),
    ...(userId ? { createdBy: userId } : {}),
  };
  await updateGroup(
    groupId,
    (g) => ({ ...g, expenses: [expense, ...g.expenses] }),
    (g, now) => [{ table: 'bill_expenses', row: expenseRow(g.id, expense, now) }],
  );
}

export async function deleteSplitExpense(groupId: string, expenseId: string): Promise<void> {
  let removed: SplitExpense | undefined;
  await updateGroup(
    groupId,
    (g) => {
      removed = g.expenses.find((e) => e.id === expenseId);
      return { ...g, expenses: g.expenses.filter((e) => e.id !== expenseId) };
    },
    (g, now) =>
      removed
        ? [{ table: 'bill_expenses', row: { ...expenseRow(g.id, removed, now), deleted_at: now } }]
        : [],
  );
}

/** Records that `from` paid `to` back, once the user confirms it happened. */
export async function recordSettlement(
  groupId: string,
  payment: { from: string; to: string; amount: number; method?: PaymentMethod },
): Promise<void> {
  const userId = currentUserId();
  const settlement: Settlement = {
    ...payment,
    id: newId(),
    date: new Date().toISOString(),
    ...(userId ? { recordedBy: userId } : {}),
  };
  await updateGroup(
    groupId,
    (g) => ({ ...g, settlements: [settlement, ...g.settlements] }),
    (g, now) => [{ table: 'bill_settlements', row: settlementRow(g.id, settlement, now) }],
  );
}

// Hooks for cloud sync (data/cloud-sync.ts).

/** Calls `listener` after every change that needs uploading. */
export function onSplitChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

/** Row changes waiting to upload. */
export async function pendingChanges(): Promise<Change[]> {
  await load();
  return outbox;
}

/** Drops uploaded changes from the outbox, unless a newer change to the row came in since. */
export async function markPushed(pushed: Change[]): Promise<void> {
  const done = new Set(pushed);
  outbox = outbox.filter((c) => !done.has(c));
  await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
}

/**
 * Puts the bills made before signing in into the user's account: the user
 * becomes the owner, their person on each bill is linked to them, and every
 * row is queued for upload.
 */
export async function claimLocalBills(userId: string): Promise<void> {
  await load();
  if (!snapshot.groups.some((g) => !g.ownerId)) return;
  const now = new Date().toISOString();
  const changes: Change[] = [];
  const groups = snapshot.groups.map((g) => {
    if (g.ownerId) return g;
    const claimed: SplitGroup = {
      ...g,
      ownerId: userId,
      members: g.members.map((m) => (m.me ? { ...m, userId } : m)),
    };
    changes.push(...groupChanges(claimed, userId, now));
    return claimed;
  });
  await commit(groups, changes);
}

/** Shows the bills from the cloud, with changes still waiting to upload applied on top. */
export async function applyCloud(cloud: CloudData, userId: string): Promise<void> {
  await load();
  const localOnly = snapshot.groups.filter((g) => !g.ownerId);
  publish(buildGroups(cloud, outbox, localOnly, userId));
  await AsyncStorage.setItem(KEY, JSON.stringify(snapshot.groups));
}
