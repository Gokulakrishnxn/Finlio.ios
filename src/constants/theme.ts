/**
 * Finlio design tokens. Every color has a light and dark value so screens
 * follow the system appearance (HIG: Dark Mode).
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Brand = {
  purple: '#9B3FE3',
  yellow: '#FFD45C',
  positive: '#1FA35B',
  negative: '#E5484D',
  flame: '#FF7A1A',
} as const;

export const Colors = {
  light: {
    text: '#0B0B0F',
    background: '#F2F2F4',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#ECECEF',
    textSecondary: '#6B6F76',
    separator: '#E4E4E8',
    // Inverted pill used by "Add Card" and primary buttons.
    inverse: '#0B0B0F',
    onInverse: '#FFFFFF',
    // Floating surfaces such as toasts, raised above cards.
    raised: '#0B0B0F',
    tint: Brand.purple,
  },
  dark: {
    text: '#FFFFFF',
    background: '#000000',
    backgroundElement: '#1A1A1D',
    backgroundSelected: '#0B0B0D',
    textSecondary: '#9A9EA6',
    separator: '#2A2A2E',
    inverse: '#1A1A1D',
    onInverse: '#FFFFFF',
    raised: '#3A3A40',
    tint: '#B26BF0',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  card: 28,
  section: 24,
  pill: 999,
} as const;

/** HIG minimum hit target. */
export const MinTouch = 44;

/** Room the tab bar takes at the bottom: the system bar natively, the floating pill bar on the web. */
export const BottomTabInset = Platform.select({ ios: 50, android: 80, web: 56 + Spacing.three }) ?? 0;
export const MaxContentWidth = 800;
/** Forms and sheets stay a comfortable column on iPad, landscape and the web. */
export const SheetMaxWidth = 640;
