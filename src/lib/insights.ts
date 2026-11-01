import { CategoryMeta, type Category, type Expense } from '@/data/mock';

export type CategoryTotal = { category: Category; total: number; share: number };

/** Spend per category, largest first, with each category's share of the total. */
export function totalsByCategory(items: Expense[]): CategoryTotal[] {
  const sums = new Map<Category, number>();
  for (const item of items) sums.set(item.category, (sums.get(item.category) ?? 0) + item.amount);
  const total = sumAmounts(items);
  return [...sums.entries()]
    .map(([category, sum]) => ({ category, total: sum, share: total ? sum / total : 0 }))
    .sort((a, b) => b.total - a.total);
}

export function sumAmounts(items: Expense[]): number {
  return items.reduce((acc, item) => acc + item.amount, 0);
}

/** Expenses dated in the same calendar month as `now`. */
export function inMonth(items: Expense[], now = new Date()): Expense[] {
  return items.filter((item) => {
    const d = new Date(item.date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
}

export const categoryLabel = (c: Category) => CategoryMeta[c].label;
