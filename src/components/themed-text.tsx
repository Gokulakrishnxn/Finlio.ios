import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Sizes follow the iOS text styles (Large Title 34, Title 2 22, Headline 17,
// Body 17, Subheadline 15, Footnote 13). Text scales with Dynamic Type because
// React Native's allowFontScaling is on by default.
export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'section' | 'headline' | 'small' | 'smallBold' | 'caption' | 'money' | 'link' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: {
    fontSize: 17,
    lineHeight: 22,
  },
  title: {
    fontSize: 34,
    lineHeight: 41,
    fontWeight: 700,
  },
  section: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: 600,
  },
  headline: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: 600,
  },
  small: {
    fontSize: 15,
    lineHeight: 20,
  },
  smallBold: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 600,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
  },
  money: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: 700,
    fontVariant: ['tabular-nums'],
  },
  link: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 600,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
