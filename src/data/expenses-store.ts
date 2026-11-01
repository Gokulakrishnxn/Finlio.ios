// On-device expense store. Screens only use the hooks and actions below,
// so the AsyncStorage backing can be swapped for SQLite or sync later.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { sampleExpenses, type Expense } from '@/data/mock';
import { computeStreak, dayKey, type Streak } from '@/lib/streak';

const KEY = 'finlio.expenses.v1';
const DAYS_KEY = 'finlio.logged-days.v1';

type Snapshot = {
  ready: boolean;
  items: Expense[];
  /** The most recent deletion, kept so it can be undone. */
  lastDeleted: Expense | null;
  /** Local days (YYYY-MM-DD) on which the user logged money; drives the streak. */
  loggedDays: string[];
};

const empty: Snapshot = { ready: false, items: [], lastDeleted: null, loggedDays: [] };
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
    let loggedDays: string[];
    try {
      const [raw, rawDays] = await Promise.all([
        AsyncStorage.getItem(KEY),
        AsyncStorage.getItem(DAYS_KEY),
      ]);
      items = raw ? (JSON.parse(raw) as Expense[]) : sampleExpenses();
      // Installs from before streaks existed: start from the days expenses fall on.
      loggedDays = rawDays
        ? (JSON.parse(rawDays) as string[])
        : [...new Set(items.map((item) => dayKey(new Date(item.date))))];
      if (!raw) await AsyncStorage.setItem(KEY, JSON.stringify(items));
      if (!rawDays) await AsyncStorage.setItem(DAYS_KEY, JSON.stringify(loggedDays));
    } catch {
      // Unreadable storage: start from samples rather than blocking the app.
      items = sampleExpenses();
      loggedDays = [];
    }
    publish({ items, loggedDays });
  })();
  return loading;
}

/**
 * Counts today toward the streak. Uses the day the user logged, not the
 * expense's date, so backdating old expenses can't fake a streak.
 */
async function markLoggedToday() {
  const today = dayKey(new Date());
  if (snapshot.loggedDays.includes(today)) return;
  publish({ loggedDays: [...snapshot.loggedDays, today] });
  await AsyncStorage.setItem(DAYS_KEY, JSON.stringify(snapshot.loggedDays));
}

/** "I didn't spend anything today": keeps the streak without an expense. */
export async function checkInNoSpend(): Promise<void> {
  await load();
  await markLoggedToday();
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

export function useStreak(): Streak & { ready: boolean } {
  const { ready, loggedDays } = useExpenses();
  return { ready, ...computeStreak(loggedDays) };
}

export type NewExpense = Omit<Expense, 'id'>;

export async function addExpense(input: NewExpense): Promise<Expense> {
  await load();
  const expense: Expense = {
    ...input,
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  };
  publish({ items: [expense, ...snapshot.items] });
  await Promise.all([persist(), markLoggedToday()]);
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
