import { describe, expect, test } from '@jest/globals';

import {
  balances,
  groupTotal,
  isSettled,
  kindFor,
  myTransfers,
  settleUp,
  splitEqually,
  unassigned,
  type SplitExpense,
  type SplitGroup,
} from '../split';

const members = ['me', 'ana', 'ben', 'cy'].map((id, i) => ({
  id,
  name: id,
  color: '#fff',
  me: i === 0,
}));

const expense = (paidBy: string, amount: number, ids = members.map((m) => m.id)): SplitExpense => ({
  id: `${paidBy}${amount}`,
  title: 'x',
  kind: 'food',
  amount,
  paidBy,
  shares: splitEqually(amount, ids),
  date: '2026-11-01T10:00:00Z',
});

const group = (
  expenses: SplitExpense[],
  settlements: SplitGroup['settlements'] = [],
): SplitGroup => ({
  id: 'g',
  name: 'Goa',
  kind: 'trip',
  members,
  expenses,
  settlements,
  createdAt: '2026-11-01T10:00:00Z',
});

const sum = (values: Iterable<number>) => [...values].reduce((a, b) => a + b, 0);

describe('splitEqually', () => {
  test('shares add up to the amount, extra paise go first', () => {
    const shares = splitEqually(100, ['a', 'b', 'c']);
    expect(shares.map((s) => s.amount)).toEqual([33.34, 33.33, 33.33]);
    expect(unassigned(100, shares)).toBe(0);
  });

  test('nobody to split with', () => {
    expect(splitEqually(50, [])).toEqual([]);
  });
});

describe('balances', () => {
  test('payer is owed what others owe', () => {
    const net = balances(group([expense('me', 400)]));
    expect(net.get('me')).toBe(300);
    expect(net.get('ana')).toBe(-100);
    expect(sum(net.values())).toBeCloseTo(0);
  });

  test('only people in the split owe', () => {
    const net = balances(group([expense('ana', 90, ['ana', 'ben'])]));
    expect(net.get('ana')).toBe(45);
    expect(net.get('ben')).toBe(-45);
    expect(net.get('me')).toBe(0);
  });

  test('settlements reduce what is owed', () => {
    const settled = group(
      [expense('me', 400)],
      [{ id: 's', from: 'ana', to: 'me', amount: 100, date: '2026-11-02T10:00:00Z' }],
    );
    const net = balances(settled);
    expect(net.get('ana')).toBe(0);
    expect(net.get('me')).toBe(200);
  });
});

describe('settleUp', () => {
  test('fewest payments, each to a creditor', () => {
    const g = group([expense('me', 400), expense('ana', 200), expense('ben', 100, ['ben', 'cy'])]);
    const transfers = settleUp(balances(g));
    expect(transfers.length).toBeLessThanOrEqual(members.length - 1);
    // Applying the transfers leaves everyone at zero.
    const after = group(
      g.expenses,
      transfers.map((t, i) => ({ ...t, id: `${i}`, date: g.createdAt })),
    );
    expect(isSettled(after)).toBe(true);
  });

  test('nothing to settle', () => {
    expect(settleUp(balances(group([])))).toEqual([]);
  });

  test('group total', () => {
    expect(groupTotal(group([expense('me', 10.1), expense('ana', 20.2)]))).toBe(30.3);
  });
});

describe('myTransfers', () => {
  test('only payments the user is part of, largest first', () => {
    const g = group([expense('me', 400), expense('ana', 200, ['ana', 'ben'])]);
    const mine = myTransfers([g]);
    expect(mine.every((t) => t.from === 'me' || t.to === 'me')).toBe(true);
    expect(mine.every((t) => t.owedToMe === (t.to === 'me'))).toBe(true);
    expect(mine.map((t) => t.amount)).toEqual([...mine.map((t) => t.amount)].sort((a, b) => b - a));
    expect(mine.length).toBeGreaterThan(0);
  });
});

describe('kindFor', () => {
  test('matches common purposes, falls back to other', () => {
    expect(kindFor('Goa trip')).toBe('trip');
    expect(kindFor('Flat rent')).toBe('home');
    expect(kindFor('Friday dinner')).toBe('dining');
    expect(kindFor('Riya’s birthday party')).toBe('event');
    expect(kindFor('Cricket kit')).toBe('other');
  });
});
