import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

export type TabDef = {
  name: 'index' | 'expenses' | 'split' | 'analytics' | 'settings';
  href: '/' | '/expenses' | '/split' | '/analytics' | '/settings';
  label: string;
  // Outline when idle, filled when selected (HIG: Tab bars).
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
};

// Android's bottom navigation holds at most five tabs; this list is at the limit.
export const Tabs: TabDef[] = [
  { name: 'index', href: '/', label: 'Home', sf: { default: 'house', selected: 'house.fill' }, md: 'home' },
  {
    name: 'expenses',
    href: '/expenses',
    label: 'Expenses',
    sf: { default: 'wallet.bifold', selected: 'wallet.bifold.fill' },
    md: 'wallet',
  },
  {
    name: 'split',
    href: '/split',
    label: 'Split',
    sf: { default: 'person.2', selected: 'person.2.fill' },
    md: 'group',
  },
  {
    name: 'analytics',
    href: '/analytics',
    label: 'Analytics',
    sf: { default: 'chart.bar', selected: 'chart.bar.fill' },
    md: 'bar_chart',
  },
  {
    name: 'settings',
    href: '/settings',
    label: 'Settings',
    sf: { default: 'gearshape', selected: 'gearshape.fill' },
    md: 'settings',
  },
];
