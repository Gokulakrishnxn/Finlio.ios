// Building blocks shared by the first-launch screens.
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';

/** Full-height page with content up top and actions pinned to the bottom. */
export function OnboardingPage({
  children,
  footer,
  background,
}: {
  children: ReactNode;
  footer?: ReactNode;
  background?: string;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  return (
    <ScrollView
      style={[styles.page, { backgroundColor: background ?? theme.background }]}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      <View
        style={[
          styles.column,
          sides,
          { paddingTop: insets.top + Spacing.three, paddingBottom: insets.bottom + Spacing.three },
        ]}>
        <View style={styles.body}>{children}</View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </ScrollView>
  );
}

/** Large pill button (HIG: 50pt+ for primary onboarding actions). */
export function PillButton({
  label,
  onPress,
  icon,
  color,
  textColor,
  busy = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  color: string;
  textColor: string;
  busy?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: color },
        (pressed || busy) && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {busy ? (
        <ActivityIndicator color={textColor} />
      ) : icon ? (
        <Icon name={icon} size={18} color={textColor} />
      ) : null}
      <ThemedText type="headline" style={{ color: textColor, flexShrink: 1, textAlign: 'center' }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  column: { ...sheetColumn, flexGrow: 1 },
  body: { flexGrow: 1 },
  footer: { gap: Spacing.three },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: MinTouch + Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
});
