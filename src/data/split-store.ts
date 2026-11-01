// On-device store for split bills. Friends live on this phone. An invite is a
// note the user shares themselves; Finlio has no server and never messages anyone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import {
  cleanName,
  memberColors,
  uniquePeople,
  type ExpenseKind,
  type GroupKind,
  type Member,
  type PaymentMethod,
  type Share,
  type SplitGroup,
  type SplitPerson,
} from '@/lib/split';

const KEY = 'finlio.split.v1';

type Snapshot = { ready: boolean; groups: SplitGroup[] };

const empty: Snapshot = { ready: false, groups: [] };
let snapshot: Snapshot = empty;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function publish(groups: SplitGroup[]) {
  snapshot = { ready: true, groups };
  listeners.forEach((l) => l());
}

function save() {
  return AsyncStorage.setItem(KEY, JSON.stringify(snapshot.groups));
}

function load() {
  loading ??= (async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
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

async function updateGroup(id: string, change: (group: SplitGroup) => SplitGroup) {
  await load();
  publish(snapshot.groups.map((g) => (g.id === id ? change(g) : g)));
  await save();
}

/** Creates a group with the user plus the named friends. Returns its id. */
export async function createGroup(input: {
  name: string;
  kind: GroupKind;
  myName: string;
  friends: SplitPerson[];
}): Promise<string> {
  await load();
  const mine = cleanName(input.myName) || 'You';
  const friends = uniquePeople([mine, 'You'], input.friends);
  const members: Member[] = [
    { id: newId(), name: mine, color: memberColors[0], me: true },
    ...friends.map((friend, i) => ({
      id: newId(),
      name: friend.name,
      color: memberColors[(i + 1) % memberColors.length],
      ...(friend.phone ? { phone: friend.phone } : {}),
      ...(friend.invitedAt ? { invitedAt: friend.invitedAt } : {}),
    })),
  ];
  const group: SplitGroup = {
    id: newId(),
    name: cleanName(input.name),
    kind: input.kind,
    members,
    expenses: [],
    settlements: [],
    createdAt: new Date().toISOString(),
  };
  publish([group, ...snapshot.groups]);
  await save();
  return group.id;
}

export async function deleteGroup(id: string): Promise<void> {
  await load();
  publish(snapshot.groups.filter((g) => g.id !== id));
  await save();
}

export async function addMembers(groupId: string, people: SplitPerson[]): Promise<void> {
  await updateGroup(groupId, (g) => {
    const fresh = uniquePeople(
      g.members.map((m) => m.name),
      people,
    );
    return {
      ...g,
      members: [
        ...g.members,
        ...fresh.map((person, i) => ({
          id: newId(),
          name: person.name,
          color: memberColors[(g.members.length + i) % memberColors.length],
          ...(person.phone ? { phone: person.phone } : {}),
        })),
      ],
    };
  });
}

/** Records that an invite was shared for these members. Does not contact them. */
export async function markInvited(groupId: string, memberIds: string[]): Promise<void> {
  const now = new Date().toISOString();
  const ids = new Set(memberIds);
  await updateGroup(groupId, (g) => ({
    ...g,
    members: g.members.map((m) => (ids.has(m.id) && !m.me ? { ...m, invitedAt: now } : m)),
  }));
}

export async function addSplitExpense(
  groupId: string,
  input: { title: string; kind: ExpenseKind; amount: number; paidBy: string; shares: Share[] },
): Promise<void> {
  const expense = { ...input, id: newId(), date: new Date().toISOString() };
  await updateGroup(groupId, (g) => ({ ...g, expenses: [expense, ...g.expenses] }));
}

export async function deleteSplitExpense(groupId: string, expenseId: string): Promise<void> {
  await updateGroup(groupId, (g) => ({
    ...g,
    expenses: g.expenses.filter((e) => e.id !== expenseId),
  }));
}

/** Saves a member's UPI ID for paying them next time. */
export async function setMemberUpi(groupId: string, memberId: string, upi: string): Promise<void> {
  await updateGroup(groupId, (g) => ({
    ...g,
    members: g.members.map((m) => (m.id === memberId ? { ...m, upi: upi.trim() } : m)),
  }));
}

/** Records that `from` paid `to` back, once the user confirms it happened. */
export async function recordSettlement(
  groupId: string,
  payment: { from: string; to: string; amount: number; method?: PaymentMethod },
): Promise<void> {
  const settlement = { ...payment, id: newId(), date: new Date().toISOString() };
  await updateGroup(groupId, (g) => ({ ...g, settlements: [settlement, ...g.settlements] }));
}
