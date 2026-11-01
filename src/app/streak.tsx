import { router } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { checkInNoSpend, useExpenses, useStreak } from '@/data/expenses-store';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { LOCALE } from '@/lib/format';
import { LIT_AFTER_DAYS, addDays, dayKey, hoursLeftToday, type Streak } from '@/lib/streak';

const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'narrow' });
const weekdayLong = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' });

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

function statusLine(s: Streak): string {
  if (s.atRisk) return `Log today to keep your streak. It ends in ${hoursLeftToday()}h.`;
  if (s.count === 0) return 'Log an expense or a no-spend day to start a streak.';
  if (!s.lit) {
    const left = LIT_AFTER_DAYS - s.count;
    return `Logged today. ${left} more ${left === 1 ? 'day' : 'days'} to light your flame.`;
  }
  return 'Logged today. Your flame is lit. See you tomorrow!';
}

export default function StreakScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const streak = useStreak();
  const { loggedDays } = useExpenses();
  const logged = new Set(loggedDays);
  const today = new Date();
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <Pressable accessibilityRole="button" onPress={close} style={styles.done}>
          <ThemedText type="headline" style={{ color: theme.tint }}>
            Done
          </ThemedText>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, sides, { paddingBottom: insets.bottom + Spacing.five }]}>
        <View
          style={styles.hero}
          accessible
          accessibilityLabel={`${streak.count} day streak. Longest ${streak.longest} days.`}>
          <Icon
            name={{ ios: 'flame.fill', android: 'local_fire_department' }}
            size={88}
            color={streak.lit ? Brand.flame : theme.textSecondary}
          />
          <ThemedText type="money" style={styles.bigCount}>
            {streak.count}
          </ThemedText>
          <ThemedText type="headline">day streak</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {statusLine(streak)}
          </ThemedText>
        </View>

        <Section title="This week">
          <View style={styles.week}>
            {week.map((day) => {
              const isToday = dayKey(day) === dayKey(today);
              const done = logged.has(dayKey(day));
              return (
                <View
                  key={dayKey(day)}
                  style={styles.day}
                  accessible
                  accessibilityLabel={`${weekdayLong.format(day)}${isToday ? ', today' : ''}, ${done ? 'logged' : 'not logged'}`}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {weekday.format(day)}
                  </ThemedText>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: done ? Brand.flame : theme.backgroundSelected },
                      isToday && { borderColor: theme.text, borderWidth: 2 },
                    ]}>
                    {done ? (
                      <Icon name={{ ios: 'checkmark', android: 'check' }} size={14} color="#FFFFFF" />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
          <View style={styles.stats}>
            <View style={styles.stat}>
              <ThemedText type="section">{streak.count}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                Current
              </ThemedText>
            </View>
            <View style={[styles.statDivider, { backgroundColor: theme.separator }]} />
            <View style={styles.stat}>
              <ThemedText type="section">{streak.longest}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                Longest
              </ThemedText>
            </View>
          </View>
        </Section>

        {!streak.loggedToday ? (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/expense')}
              style={({ pressed }) => [
                styles.primary,
                { backgroundColor: theme.tint },
                pressed && { opacity: 0.7 },
              ]}>
              <ThemedText type="headline" style={styles.onPrimary}>
                Log an Expense
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={checkInNoSpend}
              style={({ pressed }) => [
                styles.secondary,
                { backgroundColor: theme.backgroundElement },
                pressed && { opacity: 0.7 },
              ]}>
              <ThemedText type="headline">I Didn&apos;t Spend Today</ThemedText>
            </Pressable>
          </View>
        ) : null}

        <Section title="How streaks work">
          <ThemedText type="small" themeColor="textSecondary">
            Log your money every day: add an expense, or check in a no-spend day. Keep it up for{' '}
            {LIT_AFTER_DAYS} days in a row and your flame lights up. Miss a day and the streak starts
            over. The hourglass means today isn&apos;t logged yet.
          </ThemedText>
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    ...sheetColumn,
  },
  done: { minHeight: MinTouch, minWidth: 64, alignItems: 'flex-end', justifyContent: 'center' },
  content: { ...sheetColumn, gap: Spacing.three },
  hero: { alignItems: 'center', gap: Spacing.one, paddingVertical: Spacing.three },
  bigCount: { fontSize: 56, lineHeight: 64 },
  center: { textAlign: 'center', paddingHorizontal: Spacing.four },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: Spacing.two },
  dot: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, alignItems: 'center', gap: Spacing.half },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  actions: { gap: Spacing.two },
  primary: {
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondary: {
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onPrimary: { color: '#FFFFFF' },
});
