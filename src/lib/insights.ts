import type { Category, Expense } from '@/data/mock';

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

/** A calendar month, or a whole year when `month` is null (0 = January). */
export type Period = { year: number; month: number | null };

export const currentPeriod = (now = new Date()): Period => ({
  year: now.getFullYear(),
  month: now.getMonth(),
});

export function inPeriod(items: Expense[], period: Period): Expense[] {
  return items.filter((item) => {
    const d = new Date(item.date);
    return (
      d.getFullYear() === period.year && (period.month === null || d.getMonth() === period.month)
    );
  });
}

/** The month or year before `period`. */
export function previousPeriod({ year, month }: Period): Period {
  if (month === null) return { year: year - 1, month: null };
  return month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 };
}

/** Years with any spending, newest first; always includes the current year. */
export function yearsWithSpending(items: Expense[], now = new Date()): number[] {
  const years = new Set([now.getFullYear()]);
  for (const item of items) years.add(new Date(item.date).getFullYear());
  return [...years].sort((a, b) => b - a);
}

/** Months of `year` that can be picked: up to this month in the current year. */
export function selectableMonths(year: number, now = new Date()): number[] {
  const last = year === now.getFullYear() ? now.getMonth() : year > now.getFullYear() ? -1 : 11;
  return Array.from({ length: last + 1 }, (_, m) => m);
}

/** Spend in each month of `year`, January first. */
export function monthlyTotals(items: Expense[], year: number): number[] {
  const totals = Array<number>(12).fill(0);
  for (const item of items) {
    const d = new Date(item.date);
    if (d.getFullYear() === year) totals[d.getMonth()] += item.amount;
  }
  return totals;
}

/** Days of `period` that have happened so far (all of them for past periods). */
export function daysElapsed({ year, month }: Period, now = new Date()): number {
  const start = new Date(year, month ?? 0, 1);
  const end = month === null ? new Date(year + 1, 0, 1) : new Date(year, month + 1, 1);
  const until = now < end ? now : end;
  if (until <= start) return 0;
  return Math.ceil((until.getTime() - start.getTime()) / 86_400_000);
}

/** Relative change from `previous` to `current`, or null when there's nothing to compare. */
export function change(current: number, previous: number): number | null {
  return previous > 0 ? (current - previous) / previous : null;
}

/**
 * The largest categories, with the rest folded into one "others" entry so
 * charts stay readable.
 */
export function topCategories(totals: CategoryTotal[], count: number) {
  const top = totals.slice(0, count);
  const rest = totals.slice(count);
  const others = rest.reduce((sum, t) => sum + t.total, 0);
  const othersShare = rest.reduce((sum, t) => sum + t.share, 0);
  return {
    top,
    others: rest.length ? { total: others, share: othersShare } : null,
  };
}

export type DayGroup = { key: string; date: string; total: number; items: Expense[] };

/** Expenses grouped by local calendar day, newest day (and expense) first. */
export function groupByDay(items: Expense[]): DayGroup[] {
  const groups: DayGroup[] = [];
  const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date));
  for (const expense of sorted) {
    const d = new Date(expense.date);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const last = groups[groups.length - 1];
    if (last?.key === key) {
      last.items.push(expense);
      last.total += expense.amount;
    } else {
      groups.push({ key, date: expense.date, total: expense.amount, items: [expense] });
    }
  }
  return groups;
}
