import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title?: string;
  subtitle?: string;
  /** Rendered instead of the default large title, e.g. Home's greeting row. */
  header?: ReactNode;
  /** Trailing control on the large-title row, e.g. an add button. */
  titleAccessory?: ReactNode;
  children: ReactNode;
};

/**
 * Scrollable tab screen: respects safe areas and leaves room for the floating
 * tab bar so content can scroll beneath it without being hidden.
 */
export function Screen({ title, subtitle, header, titleAccessory, children }: Props) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + Spacing.two,
          paddingBottom: insets.bottom + BottomTabInset + Spacing.four,
          paddingLeft: insets.left + Spacing.three,
          paddingRight: insets.right + Spacing.three,
        },
      ]}>
      <View style={styles.inner}>
        {header ?? (
          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <ThemedText type="title" accessibilityRole="header" style={styles.title}>
                {title}
              </ThemedText>
              {titleAccessory}
            </View>
            {subtitle ? <ThemedText themeColor="textSecondary">{subtitle}</ThemedText> : null}
          </View>
        )}
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { flexShrink: 1, minWidth: 0 },
  titleBlock: {
    gap: Spacing.half,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
  },
});
