import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Amount, MonthStrip, TickBar, periodLabel } from '@/components/analytics';
import { ExpenseRow } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { PeriodMenu } from '@/components/period-menu';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useExpenses } from '@/data/expenses-store';
import { CategoryMeta, categories, type Category } from '@/data/mock';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { formatDay } from '@/lib/format';
import {
  currentPeriod,
  inPeriod,
  selectableMonths,
  sumAmounts,
  totalsByCategory,
  yearsWithSpending,
  type Period,
} from '@/lib/insights';

const close = () => (router.canGoBack() ? router.back() : router.replace('/analytics'));

const isCategory = (value: string | undefined): value is Category =>
  !!value && (categories as readonly string[]).includes(value);

/** Params are strings; fall back to this month when they're missing or odd. */
function periodFrom(year?: string, month?: string): Period {
  const y = Number(year);
  if (!Number.isInteger(y)) return currentPeriod();
  if (month === 'year') return { year: y, month: null };
  const m = Number(month);
  return Number.isInteger(m) && m >= 0 && m < 12 ? { year: y, month: m } : currentPeriod();
}

/**
 * Every expense in a period, for one category or all of them. Opened from
 * Analytics → By Category; the month and category can be changed here too.
 */
export default function CategoryScreen() {
  const theme = useTheme();
  const money = useMoney();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  // iPhone SE and small Androids: step the big total down a size.
  const compact = useWindowDimensions().width < 360;
  const params = useLocalSearchParams<{ category?: string; year?: string; month?: string }>();
  const { items } = useExpenses();

  const [period, setPeriod] = useState(() => periodFrom(params.year, params.month));
  const [category, setCategory] = useState<Category | null>(() =>
    isCategory(params.category) ? params.category : null,
  );

  const inRange = inPeriod(items, period);
  const periodTotal = sumAmounts(inRange);
  const expenses = (category ? inRange.filter((e) => e.category === category) : inRange).sort(
    (a, b) => b.date.localeCompare(a.date),
  );
  const total = sumAmounts(expenses);
  const share = periodTotal ? total / periodTotal : 0;

  // Categories with spending this period, keeping the chosen one even at zero.
  const spent = totalsByCategory(inRange).map((t) => t.category);
  const chips = category && !spent.includes(category) ? [...spent, category] : spent;

  // Group by day, newest first.
  const days: { day: string; total: number; items: typeof expenses }[] = [];
  for (const expense of expenses) {
    const day = formatDay(expense.date);
    const last = days[days.length - 1];
    if (last?.day === day) {
      last.items.push(expense);
      last.total += expense.amount;
    } else {
      days.push({ day, total: expense.amount, items: [expense] });
    }
  }

  const meta = category ? CategoryMeta[category] : null;
  const color = meta?.color ?? theme.tint;
  const name = meta?.label ?? 'All Spending';

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <PeriodMenu
          period={period}
          years={yearsWithSpending(items)}
          totalFor={(p) => {
            const list = inPeriod(items, p);
            return money.format(
              sumAmounts(category ? list.filter((e) => e.category === category) : list),
            );
          }}
          onChange={setPeriod}
        />
        <Pressable accessibilityRole="button" onPress={close} style={styles.done}>
          <ThemedText type="headline" style={{ color: theme.tint }}>
            Done
          </ThemedText>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          sides,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}>
        <View style={styles.titleRow}>
          <View style={[styles.badge, { backgroundColor: theme.backgroundElement }]}>
            <Icon
              name={meta?.icon ?? { ios: 'chart.pie.fill', android: 'pie_chart' }}
              size={22}
              color={color}
            />
          </View>
          <View style={styles.flex}>
            <ThemedText type="title" accessibilityRole="header" numberOfLines={1}>
              {name}
            </ThemedText>
            <ThemedText themeColor="textSecondary">{periodLabel(period)}</ThemedText>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          {[null, ...chips].map((c) => {
            const selected = c === category;
            return (
              <Pressable
                key={c ?? 'all'}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setCategory(c)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? theme.text : theme.backgroundElement,
                  },
                ]}>
                {c ? (
                  <View style={[styles.chipDot, { backgroundColor: CategoryMeta[c].color }]} />
                ) : null}
                <ThemedText
                  type="smallBold"
                  style={{ color: selected ? theme.background : theme.text }}>
                  {c ? CategoryMeta[c].label : 'All'}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        <Section>
          <View style={styles.summaryTop}>
            <View style={styles.flex}>
              <ThemedText type="caption" themeColor="textSecondary">
                Spent
              </ThemedText>
              <Amount
                text={money.format(total)}
                style={compact ? styles.totalCompact : styles.total}
                decimalsStyle={styles.decimals}
              />
            </View>
            <View style={styles.stats}>
              <ThemedText type="smallBold" style={styles.tabular}>
                {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
              </ThemedText>
              {category && periodTotal ? (
                <ThemedText type="caption" themeColor="textSecondary">
                  {Math.round(share * 100)}% of {periodLabel(period)}
                </ThemedText>
              ) : null}
            </View>
          </View>
          {category ? (
            <TickBar segments={[{ color, share }]} height={18} track={theme.backgroundSelected} />
          ) : null}
          <MonthStrip period={period} months={selectableMonths(period.year)} onChange={setPeriod} />
        </Section>

        {days.length ? (
          days.map((group) => (
            <Section key={group.day}>
              <View style={styles.dayHeader}>
                <ThemedText type="smallBold">{group.day}</ThemedText>
                <ThemedText type="caption" themeColor="textSecondary" style={styles.tabular}>
                  {money.format(group.total)}
                </ThemedText>
              </View>
              {group.items.map((expense) => (
                <ExpenseRow key={expense.id} expense={expense} />
              ))}
            </Section>
          ))
        ) : (
          <View style={styles.empty}>
            <Icon name={{ ios: 'tray', android: 'inbox' }} size={32} color={theme.textSecondary} />
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {`No ${meta ? `${meta.label.toLowerCase()} ` : ''}spending in ${periodLabel(period)}.`}
            </ThemedText>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...sheetColumn,
  },
  done: { minHeight: MinTouch, minWidth: 64, alignItems: 'flex-end', justifyContent: 'center' },
  content: { ...sheetColumn, gap: Spacing.three, paddingTop: Spacing.three },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  badge: {
    width: 52,
    height: 52,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { gap: Spacing.two },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch - Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  summaryTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: Spacing.three },
  total: { fontSize: 36, lineHeight: 44, fontWeight: 600, letterSpacing: -0.5, flexShrink: 1 },
  totalCompact: { fontSize: 30, lineHeight: 38, fontWeight: 600, letterSpacing: -0.5, flexShrink: 1 },
  decimals: { fontSize: 20 },
  stats: { alignItems: 'flex-end', paddingBottom: Spacing.one, gap: Spacing.half },
  tabular: { fontVariant: ['tabular-nums'] },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.five },
  center: { textAlign: 'center' },
});
