// Converts split bills to and from the rows stored in Supabase (see
// supabase/migrations/20261102000000_shared_bills.sql). Each bill, person,
// expense and payment is its own row, so people editing the same bill at once
// don't overwrite each other. Nothing is hard-deleted: rows get `deleted_at`.
import type {
  ExpenseKind,
  GroupKind,
  Member,
  PaymentMethod,
  Settlement,
  Share,
  SplitExpense,
  SplitGroup,
} from '@/lib/split';

export type BillRow = {
  id: string;
  owner_id: string;
  name: string;
  kind: string;
  purpose: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type MemberRow = {
  bill_id: string;
  id: string;
  /** Only sent for the owner's own person; accounts link through `join_bill`. */
  user_id?: string | null;
  name: string;
  phone: string | null;
  color: string;
  invited_at: string | null;
  joined_at?: string | null;
  updated_at: string;
  deleted_at: string | null;
};

export type ExpenseRow = {
  bill_id: string;
  id: string;
  title: string;
  kind: string;
  amount: number | string;
  paid_by: string;
  shares: Share[];
  /** Filled in by the database from the signed-in user. */
  created_by?: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type SettlementRow = {
  bill_id: string;
  id: string;
  from_member: string;
  to_member: string;
  amount: number | string;
  method: string | null;
  /** Filled in by the database from the signed-in user. */
  recorded_by?: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** One row to upload, kept in the outbox until Supabase has it. */
export type Change =
  | { table: 'bills'; row: BillRow }
  | { table: 'bill_members'; row: MemberRow }
  | { table: 'bill_expenses'; row: ExpenseRow }
  | { table: 'bill_settlements'; row: SettlementRow };

export type CloudData = {
  bills: BillRow[];
  members: MemberRow[];
  expenses: ExpenseRow[];
  settlements: SettlementRow[];
};

/** Upload order: a bill before its people, and people before their expenses. */
export const TABLES = ['bills', 'bill_members', 'bill_expenses', 'bill_settlements'] as const;

/** Identifies a row, so a newer change to it replaces an older one in the outbox. */
export function changeKey(change: Change): string {
  const billId = change.table === 'bills' ? change.row.id : change.row.bill_id;
  return `${change.table}:${billId}:${change.row.id}`;
}

/** Adds changes to the outbox, replacing older changes to the same rows. */
export function queueChanges(outbox: Change[], changes: Change[]): Change[] {
  const next = new Map(outbox.map((c) => [changeKey(c), c]));
  for (const change of changes) next.set(changeKey(change), change);
  return [...next.values()];
}

// Bills → rows.

export function billRow(group: SplitGroup, ownerId: string, now: string): BillRow {
  return {
    id: group.id,
    owner_id: ownerId,
    name: group.name,
    kind: group.kind,
    purpose: group.purpose ?? null,
    created_at: group.createdAt,
    updated_at: now,
    deleted_at: null,
  };
}

export function memberRow(billId: string, member: Member, userId: string | undefined, now: string) {
  const row: MemberRow = {
    bill_id: billId,
    id: member.id,
    name: member.name,
    phone: member.phone ?? null,
    color: member.color,
    invited_at: member.invitedAt ?? null,
    updated_at: now,
    deleted_at: null,
  };
  // Only the user's own person carries their account.
  if (userId && member.userId === userId) row.user_id = userId;
  return row;
}

export function expenseRow(billId: string, expense: SplitExpense, now: string): ExpenseRow {
  return {
    bill_id: billId,
    id: expense.id,
    title: expense.title,
    kind: expense.kind,
    amount: expense.amount,
    paid_by: expense.paidBy,
    shares: expense.shares,
    created_at: expense.date,
    updated_at: now,
    deleted_at: null,
  };
}

export function settlementRow(billId: string, payment: Settlement, now: string): SettlementRow {
  return {
    bill_id: billId,
    id: payment.id,
    from_member: payment.from,
    to_member: payment.to,
    amount: payment.amount,
    method: payment.method ?? null,
    created_at: payment.date,
    updated_at: now,
    deleted_at: null,
  };
}

/** Every row of a bill, for its first upload. */
export function groupChanges(group: SplitGroup, ownerId: string, now: string): Change[] {
  return [
    { table: 'bills', row: billRow(group, ownerId, now) },
    ...group.members.map((m): Change => ({
      table: 'bill_members',
      row: memberRow(group.id, m, ownerId, now),
    })),
    ...group.expenses.map((e): Change => ({
      table: 'bill_expenses',
      row: expenseRow(group.id, e, now),
    })),
    ...group.settlements.map((s): Change => ({
      table: 'bill_settlements',
      row: settlementRow(group.id, s, now),
    })),
  ];
}

// Rows → bills.

const newestFirst = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);

/** Cloud rows with not-yet-uploaded changes laid over them, by row. */
function overlay<R extends { id: string }>(
  rows: R[],
  pending: Change[],
  table: Change['table'],
  key: (row: R) => string,
): R[] {
  const byKey = new Map(rows.map((row) => [key(row), row]));
  for (const change of pending) {
    if (change.table !== table) continue;
    const row = change.row as unknown as R;
    // A pending change may leave out the account link; keep the cloud's.
    byKey.set(key(row), { ...byKey.get(key(row)), ...row });
  }
  return [...byKey.values()];
}

/**
 * The bills this device should show: everything from the cloud, with changes
 * still waiting to upload applied on top, plus bills that were never uploaded.
 */
export function buildGroups(
  cloud: CloudData,
  pending: Change[],
  localOnly: SplitGroup[],
  userId: string,
): SplitGroup[] {
  const live = <R extends { deleted_at: string | null }>(row: R) => !row.deleted_at;
  const inBill = (row: { bill_id: string; id: string }) => `${row.bill_id}:${row.id}`;
  const bills = overlay(cloud.bills, pending, 'bills', (r) => r.id).filter(live);
  const members = overlay(cloud.members, pending, 'bill_members', inBill).filter(live);
  const expenses = overlay(cloud.expenses, pending, 'bill_expenses', inBill).filter(live);
  const settlements = overlay(cloud.settlements, pending, 'bill_settlements', inBill).filter(live);

  const groups = bills.map((bill): SplitGroup => {
    const people = members
      .filter((m) => m.bill_id === bill.id)
      .map((m): Member => ({
        id: m.id,
        name: m.name,
        color: m.color,
        ...(m.user_id ? { userId: m.user_id } : {}),
        ...(m.user_id === userId ? { me: true } : {}),
        ...(m.phone ? { phone: m.phone } : {}),
        ...(m.invited_at ? { invitedAt: m.invited_at } : {}),
        ...(m.joined_at ? { joinedAt: m.joined_at } : {}),
      }));
    return {
      id: bill.id,
      name: bill.name,
      kind: bill.kind as GroupKind,
      ...(bill.purpose ? { purpose: bill.purpose } : {}),
      ownerId: bill.owner_id,
      members: people,
      expenses: expenses
        .filter((e) => e.bill_id === bill.id)
        .map((e): SplitExpense => ({
          id: e.id,
          title: e.title,
          kind: e.kind as ExpenseKind,
          amount: Number(e.amount),
          paidBy: e.paid_by,
          shares: e.shares.map((s) => ({ memberId: s.memberId, amount: Number(s.amount) })),
          date: e.created_at,
          ...(e.created_by ? { createdBy: e.created_by } : {}),
        }))
        .sort(newestFirst),
      settlements: settlements
        .filter((s) => s.bill_id === bill.id)
        .map((s): Settlement => ({
          id: s.id,
          from: s.from_member,
          to: s.to_member,
          amount: Number(s.amount),
          date: s.created_at,
          ...(s.method ? { method: s.method as PaymentMethod } : {}),
          ...(s.recorded_by ? { recordedBy: s.recorded_by } : {}),
        }))
        .sort(newestFirst),
      createdAt: bill.created_at,
    };
  });

  return [...groups, ...localOnly].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
