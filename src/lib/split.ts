// Shared-expense maths: who paid, who owes, and the fewest payments that
// settle a group. Works in whole paise (cents) so splits always add up.

export type Member = {
  id: string;
  name: string;
  color: string;
  me?: boolean;
  /** From the address book, kept on the phone with the bill. */
  phone?: string;
  /** When the user last shared an invite for this person. */
  invitedAt?: string;
  /** The account linked to this person, once they join the shared bill. */
  userId?: string;
  /** When they joined through an invite link. */
  joinedAt?: string;
};

/** Someone to put on a bill: a typed name, or a person picked from contacts. */
export type SplitPerson = { name: string; phone?: string; invitedAt?: string };

export function cleanName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * Drops blanks and names already on the bill. A second person with the same
 * name is kept when their number differs, with the last four digits added.
 */
export function uniquePeople(existing: string[], incoming: SplitPerson[]): SplitPerson[] {
  const seen = new Set(existing.map((name) => cleanName(name).toLowerCase()).filter(Boolean));
  const people: SplitPerson[] = [];
  for (const person of incoming) {
    let name = cleanName(person.name);
    if (!name) continue;
    if (seen.has(name.toLowerCase())) {
      const tail = person.phone?.replace(/\D/g, '').slice(-4);
      if (!tail) continue;
      name = `${name} ${tail}`;
      if (seen.has(name.toLowerCase())) continue;
    }
    seen.add(name.toLowerCase());
    people.push({
      name,
      ...(person.phone ? { phone: person.phone } : {}),
      ...(person.invitedAt ? { invitedAt: person.invitedAt } : {}),
    });
  }
  return people;
}

/** What one member owes for an expense. */
export type Share = { memberId: string; amount: number };

export type SplitExpense = {
  id: string;
  title: string;
  kind: ExpenseKind;
  amount: number;
  paidBy: string;
  shares: Share[];
  date: string; // ISO 8601
  /** The account that added it, on shared bills. */
  createdBy?: string;
};

/** How a repayment was made: Google Pay opened from Finlio, or cash and anything else. */
export type PaymentMethod = 'gpay' | 'cash';

/** A repayment the user confirmed: `from` paid `to`. */
export type Settlement = {
  id: string;
  from: string;
  to: string;
  amount: number;
  date: string;
  method?: PaymentMethod;
  /** The account that recorded it, on shared bills. */
  recordedBy?: string;
};

export type SplitGroup = {
  id: string;
  name: string;
  kind: GroupKind;
  /** What the bill is for in the user's own words, shown instead of the kind's label. */
  purpose?: string;
  members: Member[];
  expenses: SplitExpense[];
  settlements: Settlement[];
  createdAt: string;
  /** Last change on this device. */
  updatedAt?: string;
  /** The account that owns the bill, once it's in the cloud. Only the owner deletes it. */
  ownerId?: string;
};

/** A suggested payment to settle up. */
export type Transfer = { from: string; to: string; amount: number };

export const groupKinds = {
  trip: { label: 'Trip', emoji: '✈️' },
  home: { label: 'Home', emoji: '🏠' },
  couple: { label: 'Couple', emoji: '💞' },
  dining: { label: 'Dining', emoji: '🍽️' },
  event: { label: 'Event', emoji: '🎉' },
  other: { label: 'Other', emoji: '👥' },
} as const;
export type GroupKind = keyof typeof groupKinds;

export const expenseKinds = {
  food: { label: 'Food', emoji: '🍔' },
  stay: { label: 'Stay', emoji: '🏨' },
  travel: { label: 'Travel', emoji: '✈️' },
  transport: { label: 'Cab', emoji: '🚕' },
  groceries: { label: 'Groceries', emoji: '🛒' },
  bills: { label: 'Bills', emoji: '🧾' },
  fun: { label: 'Fun', emoji: '🎮' },
  other: { label: 'Other', emoji: '😊' },
} as const;
export type ExpenseKind = keyof typeof expenseKinds;

/** Pastel avatar colours, as in the design; text on them is always dark. */
export const memberColors = ['#C9B8FF', '#BDEFC9', '#FFD7A8', '#FFC2D1', '#B9E3FF', '#F3E3A1'];

const toPaise = (amount: number) => Math.round(amount * 100);
const fromPaise = (paise: number) => paise / 100;

/**
 * Splits `amount` evenly; leftover paise go to the first members so the
 * shares always add up to the amount exactly.
 */
export function splitEqually(amount: number, memberIds: string[]): Share[] {
  if (!memberIds.length) return [];
  const total = toPaise(amount);
  const base = Math.floor(total / memberIds.length);
  const extra = total - base * memberIds.length;
  return memberIds.map((memberId, i) => ({
    memberId,
    amount: fromPaise(base + (i < extra ? 1 : 0)),
  }));
}

/** Paise left to assign in a custom split; 0 when the shares match the amount. */
export function unassigned(amount: number, shares: Share[]): number {
  return fromPaise(toPaise(amount) - shares.reduce((sum, s) => sum + toPaise(s.amount), 0));
}

/**
 * Net position per member: positive means the group owes them, negative
 * means they owe the group. Always sums to zero.
 */
export function balances(group: Pick<SplitGroup, 'members' | 'expenses' | 'settlements'>) {
  const paise = new Map<string, number>(group.members.map((m) => [m.id, 0]));
  const add = (id: string, value: number) => paise.set(id, (paise.get(id) ?? 0) + value);
  for (const expense of group.expenses) {
    add(expense.paidBy, toPaise(expense.amount));
    for (const share of expense.shares) add(share.memberId, -toPaise(share.amount));
  }
  for (const s of group.settlements) {
    add(s.from, toPaise(s.amount));
    add(s.to, -toPaise(s.amount));
  }
  return new Map([...paise].map(([id, value]) => [id, fromPaise(value)]));
}

/**
 * The payments that settle everyone up: each debtor pays the largest
 * creditor first, which needs at most one fewer payment than members.
 */
export function settleUp(net: Map<string, number>): Transfer[] {
  const creditors = [...net].filter(([, v]) => v > 0).map(([id, v]) => ({ id, left: toPaise(v) }));
  const debtors = [...net].filter(([, v]) => v < 0).map(([id, v]) => ({ id, left: -toPaise(v) }));
  creditors.sort((a, b) => b.left - a.left);
  debtors.sort((a, b) => b.left - a.left);

  const transfers: Transfer[] = [];
  let c = 0;
  let d = 0;
  while (c < creditors.length && d < debtors.length) {
    const pay = Math.min(creditors[c].left, debtors[d].left);
    if (pay > 0)
      transfers.push({ from: debtors[d].id, to: creditors[c].id, amount: fromPaise(pay) });
    creditors[c].left -= pay;
    debtors[d].left -= pay;
    if (!creditors[c].left) c++;
    if (!debtors[d].left) d++;
  }
  return transfers;
}

export const groupTotal = (group: Pick<SplitGroup, 'expenses'>) =>
  fromPaise(group.expenses.reduce((sum, e) => sum + toPaise(e.amount), 0));

export const meIn = (group: Pick<SplitGroup, 'members'>) => group.members.find((m) => m.me);

/** A group is active until every balance is zero. */
export const isSettled = (group: SplitGroup) => [...balances(group).values()].every((v) => v === 0);

/** A payment the user is part of, across every bill. */
export type MyTransfer = Transfer & { group: SplitGroup; owedToMe: boolean };

/** What the user should pay or collect: their side of each bill's settle-up plan. */
export function myTransfers(groups: SplitGroup[]): MyTransfer[] {
  const mine: MyTransfer[] = [];
  for (const group of groups) {
    const me = meIn(group);
    if (!me) continue;
    for (const t of settleUp(balances(group))) {
      if (t.from === me.id || t.to === me.id) mine.push({ ...t, group, owedToMe: t.to === me.id });
    }
  }
  return mine.sort((a, b) => b.amount - a.amount);
}

// Checked in order; the first match picks the bill's emoji.
const KIND_WORDS: [RegExp, GroupKind][] = [
  [/trip|travel|tour|holiday|vacation|flight|goa|manali|road|beach|trek/, 'trip'],
  [/flat|rent|home|house|room|pg|hostel|grocer|electric|wifi|maid/, 'home'],
  [/couple|date|us two|anniversary/, 'couple'],
  [/dinner|lunch|breakfast|brunch|food|cafe|restaurant|drinks|pizza|biryani/, 'dining'],
  [/party|birthday|bday|wedding|event|concert|festival|match|club|gift/, 'event'],
];

/** Picks the closest kind for a purpose the user typed, for the bill's emoji. */
export function kindFor(purpose: string): GroupKind {
  const text = purpose.toLowerCase();
  return KIND_WORDS.find(([pattern]) => pattern.test(text))?.[1] ?? 'other';
}
