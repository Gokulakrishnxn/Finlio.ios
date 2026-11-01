import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

export type TabDef = {
  name: 'index' | 'expenses' | 'analytics' | 'settings';
  href: '/' | '/expenses' | '/analytics' | '/settings';
  label: string;
  // Outline when idle, filled when selected (HIG: Tab bars).
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
};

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
