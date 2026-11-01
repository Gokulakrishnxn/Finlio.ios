// Sample data until Finlio has real storage and sync. Shapes here are the
// ones screens depend on, so keep them stable when wiring a backend.
import type { IconName } from '@/components/icon';

export const categories = [
  'groceries',
  'dining',
  'shopping',
  'transport',
  'utilities',
  'entertainment',
  'health',
  'housing',
  'taxes',
  'transfers',
  'other',
] as const;
export type Category = (typeof categories)[number];

export const CategoryMeta: Record<Category, { label: string; icon: IconName; color: string }> = {
  housing: { label: 'Housing', icon: { ios: 'house', android: 'home' }, color: '#9B3FE3' },
  utilities: { label: 'Utilities', icon: { ios: 'bolt', android: 'bolt' }, color: '#3E8BF5' },
  groceries: { label: 'Groceries', icon: { ios: 'cart', android: 'shopping_cart' }, color: '#1FA35B' },
  taxes: { label: 'Taxes', icon: { ios: 'building.columns', android: 'account_balance' }, color: '#F2A93B' },
  transport: { label: 'Transport', icon: { ios: 'car', android: 'directions_car' }, color: '#14B8A6' },
  dining: { label: 'Dining', icon: { ios: 'fork.knife', android: 'restaurant' }, color: '#E5484D' },
  shopping: { label: 'Shopping', icon: { ios: 'bag', android: 'shopping_bag' }, color: '#EC4899' },
  entertainment: { label: 'Entertainment', icon: { ios: 'film', android: 'movie' }, color: '#8B5CF6' },
  health: { label: 'Health', icon: { ios: 'cross.case', android: 'medical_services' }, color: '#10B981' },
  transfers: { label: 'Transfers', icon: { ios: 'arrow.left.arrow.right', android: 'swap_horiz' }, color: '#64748B' },
  other: { label: 'Other', icon: { ios: 'square.grid.2x2', android: 'category' }, color: '#94A3B8' },
};

/** Where an expense came from. Imports carry the bank's reference to avoid duplicates. */
export type ExpenseSource = 'manual' | 'sms' | 'email';

export type Expense = {
  id: string;
  title: string;
  category: Category;
  amount: number;
  date: string; // ISO 8601
  note?: string;
  source?: ExpenseSource;
  /** UPI/bank reference number from an imported alert. */
  reference?: string;
};

/** `days` before today at the given time, so sample data always looks current. */
function ago(days: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

// Seeded into storage on first launch only.
export function sampleExpenses(): Expense[] {
  return [
    { id: 's1', title: 'House Rent', category: 'housing', amount: 18000, date: ago(0, 9) },
    { id: 's2', title: 'Airtel Broadband', category: 'utilities', amount: 799, date: ago(1, 14, 21) },
    { id: 's3', title: 'BigBasket', category: 'groceries', amount: 1245.5, date: ago(2, 18, 5) },
    { id: 's4', title: 'Swiggy', category: 'dining', amount: 386, date: ago(3, 13, 30) },
    { id: 's5', title: 'Metro Card Recharge', category: 'transport', amount: 500, date: ago(4, 8, 15) },
    { id: 's6', title: 'Amazon', category: 'shopping', amount: 1499, date: ago(5, 20, 40) },
    { id: 's7', title: 'Electricity Bill', category: 'utilities', amount: 1820, date: ago(7, 10) },
    { id: 's8', title: 'Apollo Pharmacy', category: 'health', amount: 312.75, date: ago(8, 9, 45) },
  ];
}

export type PaymentCard = {
  id: string;
  last4: string;
  holder: string;
  expiry: string;
  balance: number;
  color: string;
};

export const cards: PaymentCard[] = [
  { id: 'c1', last4: '4364', holder: 'Nasara Friday G.', expiry: '08/28', balance: 39224.4, color: '#9B3FE3' },
  { id: 'c2', last4: '7216', holder: 'Nasara Friday G.', expiry: '11/27', balance: 12500, color: '#FFD45C' },
];

export type Holding = {
  symbol: string;
  name: string;
  shares: number;
  price: number;
  change: number; // day change as a ratio, e.g. 0.012 = +1.2%
};

export const holdings: Holding[] = [
  { symbol: 'AAPL', name: 'Apple', shares: 12, price: 228.4, change: 0.0124 },
  { symbol: 'MSFT', name: 'Microsoft', shares: 6, price: 431.1, change: -0.0042 },
  { symbol: 'NVDA', name: 'NVIDIA', shares: 20, price: 118.9, change: 0.0231 },
  { symbol: 'AMZN', name: 'Amazon', shares: 8, price: 186.3, change: -0.0118 },
];

export const user = { firstName: 'Nasara' };
