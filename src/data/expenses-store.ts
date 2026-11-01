// On-device expense store. Screens only use the hooks and actions below,
// so the AsyncStorage backing can be swapped for SQLite or sync later.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { sampleExpenses, type Expense } from '@/data/mock';

const KEY = 'finlio.expenses.v1';

type Snapshot = {
  ready: boolean;
  items: Expense[];
  /** The most recent deletion, kept so it can be undone. */
  lastDeleted: Expense | null;
};

const empty: Snapshot = { ready: false, items: [], lastDeleted: null };
let snapshot: Snapshot = empty;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const newestFirst = (a: Expense, b: Expense) => b.date.localeCompare(a.date);

function publish(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ready: true, ...next };
  if (next.items) snapshot.items = [...next.items].sort(newestFirst);
  listeners.forEach((l) => l());
}

function persist() {
  return AsyncStorage.setItem(KEY, JSON.stringify(snapshot.items));
}

function load() {
  loading ??= (async () => {
    let items: Expense[];
    try {
      const raw = await AsyncStorage.getItem(KEY);
      items = raw ? (JSON.parse(raw) as Expense[]) : sampleExpenses();
      if (!raw) await AsyncStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      // Unreadable storage: start from samples rather than blocking the app.
      items = sampleExpenses();
    }
    publish({ items });
  })();
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

/** All expenses, newest first. `ready` is false until storage has loaded. */
export function useExpenses(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => empty);
}

export type NewExpense = Omit<Expense, 'id'>;

export async function addExpense(input: NewExpense): Promise<Expense> {
  await load();
  const expense: Expense = {
    ...input,
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  };
  publish({ items: [expense, ...snapshot.items] });
  await persist();
  return expense;
}

export async function updateExpense(id: string, changes: NewExpense): Promise<void> {
  await load();
  publish({ items: snapshot.items.map((item) => (item.id === id ? { ...changes, id } : item)) });
  await persist();
}

export async function deleteExpense(id: string): Promise<void> {
  await load();
  const removed = snapshot.items.find((item) => item.id === id);
  if (!removed) return;
  publish({ items: snapshot.items.filter((item) => item.id !== id), lastDeleted: removed });
  await persist();
}

/** Puts the last deleted expense back. */
export async function undoDelete(): Promise<void> {
  const removed = snapshot.lastDeleted;
  if (!removed) return;
  publish({ items: [removed, ...snapshot.items], lastDeleted: null });
  await persist();
}

/** Forgets the last deletion once the undo window has passed. */
export function clearUndo() {
  if (snapshot.lastDeleted) publish({ lastDeleted: null });
}
