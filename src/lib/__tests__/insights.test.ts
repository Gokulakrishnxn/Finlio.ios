import { describe, expect, test } from '@jest/globals';

import type { Expense } from '@/data/mock';

import {
  change,
  daysElapsed,
  groupByDay,
  inPeriod,
  monthlyTotals,
  previousPeriod,
  selectableMonths,
  topCategories,
  totalsByCategory,
  yearsWithSpending,
} from '../insights';
import { relativeDay } from '../format';

const expense = (
  date: string,
  amount: number,
  category: Expense['category'] = 'groceries',
): Expense => ({
  id: date + amount,
  title: 'x',
  category,
  amount,
  date: new Date(date).toISOString(),
});

const items = [
  expense('2025-12-20T10:00', 400),
  expense('2026-01-05T10:00', 100),
  expense('2026-11-01T10:00', 250, 'dining'),
  expense('2026-11-02T10:00', 50),
];
const now = new Date('2026-11-15T12:00');

describe('periods', () => {
  test('filters by month or whole year', () => {
    expect(inPeriod(items, { year: 2026, month: 10 })).toHaveLength(2);
    expect(inPeriod(items, { year: 2026, month: null })).toHaveLength(3);
    expect(inPeriod(items, { year: 2024, month: null })).toHaveLength(0);
  });

  test('previous period wraps the year', () => {
    expect(previousPeriod({ year: 2026, month: 0 })).toEqual({
      year: 2025,
      month: 11,
    });
    expect(previousPeriod({ year: 2026, month: 5 })).toEqual({
      year: 2026,
      month: 4,
    });
    expect(previousPeriod({ year: 2026, month: null })).toEqual({
      year: 2025,
      month: null,
    });
  });

  test('years with spending, newest first, including this year', () => {
    expect(yearsWithSpending(items, now)).toEqual([2026, 2025]);
    expect(yearsWithSpending([], now)).toEqual([2026]);
  });

  test('only months that have started can be picked', () => {
    expect(selectableMonths(2026, now)).toHaveLength(11);
    expect(selectableMonths(2025, now)).toHaveLength(12);
    expect(selectableMonths(2027, now)).toEqual([]);
  });

  test('days elapsed stops at today for the current period', () => {
    expect(daysElapsed({ year: 2026, month: 10 }, now)).toBe(15);
    expect(daysElapsed({ year: 2026, month: 1 }, now)).toBe(28);
    expect(daysElapsed({ year: 2025, month: null }, now)).toBe(365);
    expect(daysElapsed({ year: 2027, month: 0 }, now)).toBe(0);
  });
});

describe('totals', () => {
  test('monthly totals for a year', () => {
    const totals = monthlyTotals(items, 2026);
    expect(totals[0]).toBe(100);
    expect(totals[10]).toBe(300);
    expect(totals.reduce((a, b) => a + b, 0)).toBe(400);
  });

  test('change needs a previous amount', () => {
    expect(change(150, 100)).toBeCloseTo(0.5);
    expect(change(50, 100)).toBeCloseTo(-0.5);
    expect(change(50, 0)).toBeNull();
  });

  test('top categories fold the rest into others', () => {
    const totals = totalsByCategory([
      expense('2026-11-01', 50, 'dining'),
      expense('2026-11-01', 30, 'groceries'),
      expense('2026-11-01', 20, 'health'),
    ]);
    const { top, others } = topCategories(totals, 1);
    expect(top.map((t) => t.category)).toEqual(['dining']);
    expect(others?.total).toBe(50);
    expect(others?.share).toBeCloseTo(0.5);
    expect(topCategories(totals, 5).others).toBeNull();
  });
});

describe('groupByDay', () => {
  test('groups by local day, newest first, with totals', () => {
    const groups = groupByDay([
      expense('2026-03-01T09:00', 10),
      expense('2026-03-02T08:00', 5),
      expense('2026-03-01T20:00', 20),
    ]);
    expect(groups.map((g) => [g.total, g.items.length])).toEqual([
      [5, 1],
      [30, 2],
    ]);
    expect(new Date(groups[1].items[0].date).getHours()).toBe(20);
  });
});

describe('relativeDay', () => {
  const now = new Date('2026-03-10T12:00');
  test('today and yesterday by name', () => {
    expect(relativeDay(new Date('2026-03-10T01:00').toISOString(), now)).toBe('Today');
    expect(relativeDay(new Date('2026-03-09T23:00').toISOString(), now)).toBe('Yesterday');
  });
  test('weekday this year, full date in another', () => {
    expect(relativeDay(new Date('2026-03-05T10:00').toISOString(), now)).toMatch(/Thursday/);
    expect(relativeDay(new Date('2025-03-05T10:00').toISOString(), now)).toMatch(/2025/);
  });
});
