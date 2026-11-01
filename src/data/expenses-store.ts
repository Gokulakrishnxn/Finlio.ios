// On-device expense store. Screens only use the hooks and actions below,
// so the AsyncStorage backing can be swapped for SQLite or sync later.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { sampleExpenses, type Category, type Expense } from '@/data/mock';
import { merchantKey, type LearnedCategories } from '@/lib/messages/categorize';
import { computeStreak, dayKey, type Streak } from '@/lib/streak';

const KEY = 'finlio.expenses.v1';
const DAYS_KEY = 'finlio.logged-days.v1';
const LEARNED_KEY = 'finlio.learned-categories.v1';

type Snapshot = {
  ready: boolean;
  items: Expense[];
  /** The most recent deletion, kept so it can be undone. */
  lastDeleted: Expense | null;
  /** Local days (YYYY-MM-DD) on which the user logged money; drives the streak. */
  loggedDays: string[];
  /** Categories the user chose for imported merchants, reused next time. */
  learned: LearnedCategories;
};

const empty: Snapshot = { ready: false, items: [], lastDeleted: null, loggedDays: [], learned: {} };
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
    let learned: LearnedCategories = {};
    try {
      const [raw, rawDays, rawLearned] = await Promise.all([
        AsyncStorage.getItem(KEY),
        AsyncStorage.getItem(DAYS_KEY),
        AsyncStorage.getItem(LEARNED_KEY),
      ]);
      items = raw ? (JSON.parse(raw) as Expense[]) : sampleExpenses();
      if (rawLearned) learned = JSON.parse(rawLearned) as LearnedCategories;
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
    publish({ items, loggedDays, learned });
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

/** True if an imported alert with this bank reference is already saved. */
export function hasReference(reference: string | undefined): boolean {
  return !!reference && snapshot.items.some((item) => item.reference === reference);
}

/**
 * Saves expenses read from bank messages, skipping any whose reference is
 * already stored (the same alert pasted or forwarded twice).
 */
export async function importExpenses(
  inputs: Omit<Expense, 'id'>[],
): Promise<{ added: number; duplicates: number }> {
  await load();
  const seen = new Set(snapshot.items.map((item) => item.reference).filter(Boolean));
  const fresh: Expense[] = [];
  for (const input of inputs) {
    if (input.reference && seen.has(input.reference)) continue;
    if (input.reference) seen.add(input.reference);
    fresh.push({ ...input, id: newId() });
  }
  if (fresh.length) {
    publish({ items: [...fresh, ...snapshot.items] });
    await Promise.all([persist(), markLoggedToday()]);
  }
  return { added: fresh.length, duplicates: inputs.length - fresh.length };
}

/** Remembers the user's category for a merchant so future imports use it. */
export async function learnCategory(merchant: string, category: Category): Promise<void> {
  await load();
  const key = merchantKey(merchant);
  if (!key || snapshot.learned[key] === category) return;
  publish({ learned: { ...snapshot.learned, [key]: category } });
  await AsyncStorage.setItem(LEARNED_KEY, JSON.stringify(snapshot.learned));
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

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
  const expense: Expense = { ...input, id: newId() };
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

/** Moves every expense (and learned merchant) in one category to another. */
export async function recategorize(from: Category, to: Category): Promise<void> {
  await load();
  const learned = Object.fromEntries(
    Object.entries(snapshot.learned).map(([merchant, c]) => [merchant, c === from ? to : c]),
  );
  publish({
    items: snapshot.items.map((item) => (item.category === from ? { ...item, category: to } : item)),
    learned,
  });
  await Promise.all([persist(), AsyncStorage.setItem(LEARNED_KEY, JSON.stringify(learned))]);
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
