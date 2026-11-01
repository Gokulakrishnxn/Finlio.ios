// Spending categories: Finlio's built-in set plus the user's own, each with
// an icon from the in-built set below. Custom ones are stored on the device.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { IconName } from '@/components/icon';
import { recategorize } from '@/data/expenses-store';

export type CategoryInfo = {
  id: string;
  label: string;
  icon: IconName;
  color: string;
  /** Made by the user, so it can be edited or deleted. */
  custom?: boolean;
};

export const builtinCategories: CategoryInfo[] = [
  {
    id: 'groceries',
    label: 'Groceries',
    icon: { ios: 'cart', android: 'shopping_cart' },
    color: '#1FA35B',
  },
  {
    id: 'dining',
    label: 'Dining',
    icon: { ios: 'fork.knife', android: 'restaurant' },
    color: '#E5484D',
  },
  {
    id: 'shopping',
    label: 'Shopping',
    icon: { ios: 'bag', android: 'shopping_bag' },
    color: '#EC4899',
  },
  {
    id: 'transport',
    label: 'Transport',
    icon: { ios: 'car', android: 'directions_car' },
    color: '#14B8A6',
  },
  { id: 'utilities', label: 'Utilities', icon: { ios: 'bolt', android: 'bolt' }, color: '#3E8BF5' },
  {
    id: 'entertainment',
    label: 'Entertainment',
    icon: { ios: 'film', android: 'movie' },
    color: '#8B5CF6',
  },
  {
    id: 'health',
    label: 'Health',
    icon: { ios: 'cross.case', android: 'medical_services' },
    color: '#10B981',
  },
  { id: 'housing', label: 'Housing', icon: { ios: 'house', android: 'home' }, color: '#9B3FE3' },
  {
    id: 'taxes',
    label: 'Taxes',
    icon: { ios: 'building.columns', android: 'account_balance' },
    color: '#F2A93B',
  },
  {
    id: 'transfers',
    label: 'Transfers',
    icon: { ios: 'arrow.left.arrow.right', android: 'swap_horiz' },
    color: '#64748B',
  },
  {
    id: 'other',
    label: 'Other',
    icon: { ios: 'square.grid.2x2', android: 'category' },
    color: '#94A3B8',
  },
];

/** Where expenses land when their category is deleted. */
export const FALLBACK_CATEGORY = 'other';

/** Icons a custom category can use: SF Symbols on iOS, Material Symbols elsewhere. */
export const categoryIcons: IconName[] = [
  { ios: 'cart', android: 'shopping_cart' },
  { ios: 'fork.knife', android: 'restaurant' },
  { ios: 'cup.and.saucer', android: 'local_cafe' },
  { ios: 'birthday.cake', android: 'cake' },
  { ios: 'bag', android: 'shopping_bag' },
  { ios: 'tshirt', android: 'checkroom' },
  { ios: 'gift', android: 'redeem' },
  { ios: 'car', android: 'directions_car' },
  { ios: 'bus', android: 'directions_bus' },
  { ios: 'airplane', android: 'flight' },
  { ios: 'fuelpump', android: 'local_gas_station' },
  { ios: 'bicycle', android: 'pedal_bike' },
  { ios: 'house', android: 'home' },
  { ios: 'bolt', android: 'bolt' },
  { ios: 'drop', android: 'water_drop' },
  { ios: 'wifi', android: 'wifi' },
  { ios: 'iphone', android: 'smartphone' },
  { ios: 'tv', android: 'tv' },
  { ios: 'film', android: 'movie' },
  { ios: 'gamecontroller', android: 'sports_esports' },
  { ios: 'music.note', android: 'music_note' },
  { ios: 'book', android: 'menu_book' },
  { ios: 'graduationcap', android: 'school' },
  { ios: 'cross.case', android: 'medical_services' },
  { ios: 'pills', android: 'medication' },
  { ios: 'heart', android: 'favorite' },
  { ios: 'dumbbell', android: 'fitness_center' },
  { ios: 'pawprint', android: 'pets' },
  { ios: 'person.2', android: 'group' },
  { ios: 'briefcase', android: 'work' },
  { ios: 'building.columns', android: 'account_balance' },
  { ios: 'creditcard', android: 'credit_card' },
  { ios: 'banknote', android: 'payments' },
  { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  { ios: 'wrench.and.screwdriver', android: 'build' },
  { ios: 'scissors', android: 'content_cut' },
  { ios: 'leaf', android: 'eco' },
  { ios: 'beach.umbrella', android: 'beach_access' },
  { ios: 'sparkles', android: 'auto_awesome' },
  { ios: 'square.grid.2x2', android: 'category' },
];

export const categoryColors = [
  '#E5484D',
  '#FF7A1A',
  '#F2A93B',
  '#1FA35B',
  '#14B8A6',
  '#3E8BF5',
  '#9B3FE3',
  '#EC4899',
  '#8B5CF6',
  '#64748B',
];

const KEY = 'finlio.categories.v1';

type Snapshot = {
  ready: boolean;
  /** Built-ins first, then the user's own in the order they were made. */
  list: CategoryInfo[];
  /** Any id to its category; unknown ids show as Other. */
  meta: (id: string) => CategoryInfo;
  /** The category made most recently, so the form that asked for it can select it. */
  lastAdded: string | null;
};

function snapshotOf(custom: CategoryInfo[], ready: boolean, lastAdded: string | null): Snapshot {
  const list = [...builtinCategories, ...custom];
  const byId = new Map(list.map((c) => [c.id, c]));
  const fallback = byId.get(FALLBACK_CATEGORY)!;
  return { ready, list, meta: (id) => byId.get(id) ?? fallback, lastAdded };
}

const empty = snapshotOf([], false, null);
let snapshot = empty;
let custom: CategoryInfo[] = [];
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: CategoryInfo[], lastAdded = snapshot.lastAdded) {
  custom = next;
  snapshot = snapshotOf(custom, true, lastAdded);
  listeners.forEach((l) => l());
}

const save = () => AsyncStorage.setItem(KEY, JSON.stringify(custom));

function load() {
  loading ??= (async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      publish(raw ? (JSON.parse(raw) as CategoryInfo[]) : []);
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

export function useCategories(): Snapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => empty,
  );
}

const newId = () => `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export type CategoryInput = Pick<CategoryInfo, 'label' | 'icon' | 'color'>;

/** True if another category already uses this name (case-insensitive). */
export function nameTaken(label: string, exceptId?: string): boolean {
  const clean = label.trim().toLowerCase();
  return snapshot.list.some((c) => c.id !== exceptId && c.label.toLowerCase() === clean);
}

export async function addCategory(input: CategoryInput): Promise<string> {
  await load();
  const category: CategoryInfo = { ...input, label: input.label.trim(), id: newId(), custom: true };
  publish([...custom, category], category.id);
  await save();
  return category.id;
}

export async function updateCategory(id: string, input: CategoryInput): Promise<void> {
  await load();
  publish(custom.map((c) => (c.id === id ? { ...c, ...input, label: input.label.trim() } : c)));
  await save();
}

/** Removes a custom category; its expenses move to Other. */
export async function deleteCategory(id: string): Promise<void> {
  await load();
  publish(
    custom.filter((c) => c.id !== id),
    snapshot.lastAdded === id ? null : snapshot.lastAdded,
  );
  await Promise.all([save(), recategorize(id, FALLBACK_CATEGORY)]);
}
