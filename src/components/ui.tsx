import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Round icon button with a 44pt hit target. */
export function CircleButton({
  icon,
  label,
  onPress,
  size = MinTouch,
  filled = true,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  size?: number;
  filled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={Math.max(0, (MinTouch - size) / 2)}
      style={({ pressed }) => [
        styles.circle,
        {
          width: size,
          height: size,
          backgroundColor: filled ? theme.backgroundElement : 'transparent',
        },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={size * 0.42} color={theme.text} />
    </Pressable>
  );
}

/** Rounded grouped container, the building block of every screen. */
export function Section({
  title,
  action,
  onAction,
  accessory,
  children,
  style,
}: {
  title?: string;
  action?: string;
  onAction?: () => void;
  /** Extra trailing control in the header, e.g. an add button. */
  accessory?: ReactNode;
  children: ReactNode;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.section, { backgroundColor: theme.backgroundElement }, style]}>
      {title ? (
        <View style={styles.sectionHeader}>
          <ThemedText type="headline" accessibilityRole="header">
            {title}
          </ThemedText>
          <View style={styles.sectionActions}>
            {action ? (
              <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12}>
                <ThemedText type="caption" themeColor="textSecondary">
                  {action}
                </ThemedText>
              </Pressable>
            ) : null}
            {accessory}
          </View>
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Avatar({ initials, size = MinTouch }: { initials: string; size?: number }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel="Profile"
      style={[
        styles.circle,
        { width: size, height: size, backgroundColor: theme.tint },
      ]}>
      <ThemedText type="smallBold" style={{ color: '#FFFFFF' }}>
        {initials}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  section: {
    borderRadius: Radius.section,
    padding: Spacing.three,
    gap: Spacing.three,
    borderCurve: 'continuous',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
});
