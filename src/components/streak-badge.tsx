import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useStreak } from '@/data/expenses-store';
import { useTheme } from '@/hooks/use-theme';

/** Flame + day count; an hourglass shows when today still needs logging. */
export function StreakBadge() {
  const theme = useTheme();
  const streak = useStreak();
  if (!streak.ready) return <View style={styles.placeholder} />;

  const flameColor = streak.lit ? Brand.flame : theme.textSecondary;
  const status = streak.atRisk
    ? 'Log today to keep it'
    : streak.loggedToday
      ? 'Logged today'
      : 'Log today to start one';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tracking streak, ${streak.count} ${streak.count === 1 ? 'day' : 'days'}. ${status}`}
      onPress={() => router.push('/streak')}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: theme.backgroundElement },
        pressed && { opacity: 0.6 },
      ]}>
      <Icon name={{ ios: 'flame.fill', android: 'local_fire_department' }} size={20} color={flameColor} />
      <ThemedText type="headline" style={styles.count}>
        {streak.count}
      </ThemedText>
      {streak.atRisk ? (
        <Icon name={{ ios: 'hourglass', android: 'hourglass_bottom' }} size={16} color={Brand.flame} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: MinTouch,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  count: { fontVariant: ['tabular-nums'] },
  placeholder: { height: MinTouch },
});
