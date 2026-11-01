import { describe, expect, test } from '@jest/globals';

import type { SplitGroup } from '../split';
import {
  buildGroups,
  expenseRow,
  groupChanges,
  queueChanges,
  type Change,
  type CloudData,
} from '../sync';

const ME = 'user-me';
const ANA = 'user-ana';
const T1 = '2026-11-01T10:00:00.000Z';
const T2 = '2026-11-01T11:00:00.000Z';
const T3 = '2026-11-01T12:00:00.000Z';

const goa: SplitGroup = {
  id: 'goa',
  name: 'Goa',
  kind: 'trip',
  ownerId: ME,
  members: [
    { id: 'm1', name: 'Gokul', color: '#fff', me: true, userId: ME },
    { id: 'm2', name: 'Ana', color: '#000' },
  ],
  expenses: [
    {
      id: 'e1',
      title: 'Dinner',
      kind: 'food',
      amount: 1200,
      paidBy: 'm1',
      shares: [
        { memberId: 'm1', amount: 600 },
        { memberId: 'm2', amount: 600 },
      ],
      date: T1,
    },
  ],
  settlements: [],
  createdAt: T1,
};

/** The cloud as it looks after the bill above was uploaded. */
function uploaded(group = goa): CloudData {
  const rows = groupChanges(group, ME, T1);
  const of = <T extends Change['table']>(table: T) =>
    rows.filter((c) => c.table === table).map((c) => c.row) as Extract<
      Change,
      { table: T }
    >['row'][];
  return {
    bills: of('bills'),
    members: of('bill_members'),
    expenses: of('bill_expenses').map((e) => ({ ...e, amount: String(e.amount), created_by: ME })),
    settlements: of('bill_settlements'),
  };
}

describe('groupChanges', () => {
  test('links only the owner’s own person to their account', () => {
    const members = groupChanges(goa, ME, T1).filter((c) => c.table === 'bill_members');
    expect(members.map((c) => c.row)).toEqual([
      expect.objectContaining({ id: 'm1', user_id: ME }),
      expect.not.objectContaining({ user_id: expect.anything() }),
    ]);
  });

  test('uploads the bill before its people and expenses', () => {
    expect(groupChanges(goa, ME, T1).map((c) => c.table)).toEqual([
      'bills',
      'bill_members',
      'bill_members',
      'bill_expenses',
    ]);
  });
});

describe('buildGroups', () => {
  test('round-trips a bill through cloud rows', () => {
    const [group] = buildGroups(uploaded(), [], [], ME);
    expect(group).toEqual({
      ...goa,
      expenses: [{ ...goa.expenses[0], createdBy: ME }],
    });
  });

  test('a friend sees themselves as “me” once they join', () => {
    const cloud = uploaded();
    cloud.members[1] = { ...cloud.members[1], user_id: ANA, joined_at: T2 };
    const [group] = buildGroups(cloud, [], [], ANA);
    expect(group.members.find((m) => m.me)).toMatchObject({ id: 'm2', joinedAt: T2 });
  });

  test('keeps expenses two people added at the same time', () => {
    const cloud = uploaded();
    const taxi = expenseRow('goa', { ...goa.expenses[0], id: 'e2', title: 'Taxi', date: T2 }, T2);
    cloud.expenses.push({ ...taxi, created_by: ANA });
    const mine: Change = {
      table: 'bill_expenses',
      row: expenseRow('goa', { ...goa.expenses[0], id: 'e3', title: 'Lunch', date: T3 }, T3),
    };
    const [group] = buildGroups(cloud, [mine], [], ME);
    expect(group.expenses.map((e) => e.title)).toEqual(['Lunch', 'Taxi', 'Dinner']);
  });

  test('hides rows deleted in the cloud or waiting to be deleted', () => {
    const cloud = uploaded();
    const deleting: Change = {
      table: 'bill_expenses',
      row: { ...expenseRow('goa', goa.expenses[0], T2), deleted_at: T2 },
    };
    expect(buildGroups(cloud, [deleting], [], ME)[0].expenses).toEqual([]);
    cloud.bills[0] = { ...cloud.bills[0], deleted_at: T2 };
    expect(buildGroups(cloud, [], [], ME)).toEqual([]);
  });

  test('a queued change to a person keeps the account the cloud linked', () => {
    const cloud = uploaded();
    cloud.members[1] = { ...cloud.members[1], user_id: ANA, joined_at: T2 };
    // Changes from the app never carry the account link.
    const { user_id: _user, joined_at: _joined, ...rest } = cloud.members[1];
    const renamed: Change = { table: 'bill_members', row: { ...rest, name: 'Ana R' } };
    const ana = buildGroups(cloud, [renamed], [], ME)[0].members[1];
    expect(ana).toMatchObject({ name: 'Ana R', userId: ANA });
  });

  test('keeps bills that were never uploaded, newest first', () => {
    const local: SplitGroup = { ...goa, id: 'pune', ownerId: undefined, createdAt: T3 };
    expect(buildGroups(uploaded(), [], [local], ME).map((g) => g.id)).toEqual(['pune', 'goa']);
  });
});

describe('queueChanges', () => {
  test('a newer change to the same row replaces the queued one', () => {
    const first: Change = { table: 'bill_expenses', row: expenseRow('goa', goa.expenses[0], T1) };
    const second: Change = {
      table: 'bill_expenses',
      row: { ...expenseRow('goa', goa.expenses[0], T2), deleted_at: T2 },
    };
    expect(queueChanges([first], [second])).toEqual([second]);
  });

  test('the same id on another bill is a different row', () => {
    const a: Change = { table: 'bill_expenses', row: expenseRow('goa', goa.expenses[0], T1) };
    const b: Change = { table: 'bill_expenses', row: expenseRow('pune', goa.expenses[0], T1) };
    expect(queueChanges([a], [b])).toHaveLength(2);
  });
});
