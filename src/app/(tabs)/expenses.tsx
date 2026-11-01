import { router } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { AddExpenseButton } from '@/components/add-expense-button';
import { Amount, TickBar, monthShort, periodLabel } from '@/components/analytics';
import { ExpenseRow } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { PeriodMenu } from '@/components/period-menu';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { CircleButton, Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useCategories } from '@/data/category-store';
import { useExpenses } from '@/data/expenses-store';
import { useMoney } from '@/hooks/use-money';
import { useTheme } from '@/hooks/use-theme';
import { relativeDay } from '@/lib/format';
import {
  change,
  currentPeriod,
  daysElapsed,
  groupByDay,
  inPeriod,
  previousPeriod,
  sumAmounts,
  topCategories,
  totalsByCategory,
  yearsWithSpending,
  type Period,
} from '@/lib/insights';

const OTHERS_COLOR = '#6B6F76';
/** Below this (iPhone SE, small Androids) the total steps down a size. */
const COMPACT = 360;

/**
 * Every expense in a month (or year): what was spent, where it went, and the
 * list itself grouped by day. Search and category chips narrow the list.
 */
export default function ExpensesScreen() {
  const theme = useTheme();
  const money = useMoney();
  const compact = useWindowDimensions().width < COMPACT;
  const { ready, items } = useExpenses();
  const { meta } = useCategories();
  const [period, setPeriod] = useState<Period>(() => currentPeriod());
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const inRange = inPeriod(items, period);
  const total = sumAmounts(inRange);
  const totals = totalsByCategory(inRange);
  const { top, others } = topCategories(totals, 3);
  const segments = [
    ...top.map((t) => ({
      key: t.category,
      label: meta(t.category).label,
      color: meta(t.category).color,
      total: t.total,
      share: t.share,
    })),
    ...(others ? [{ key: 'others', label: 'Others', color: OTHERS_COLOR, ...others }] : []),
  ];
  // Nothing spent yet: a "-100%" badge would just be noise.
  const delta = total ? change(total, sumAmounts(inPeriod(items, previousPeriod(period)))) : null;
  const previousLabel =
    period.month === null ? `${period.year - 1}` : monthShort[previousPeriod(period).month!];
  const days = daysElapsed(period);
  const largest = inRange.reduce((max, e) => Math.max(max, e.amount), 0);

  const needle = query.trim().toLowerCase();
  const shown = inRange.filter(
    (e) =>
      (!category || e.category === category) &&
      (!needle ||
        e.title.toLowerCase().includes(needle) ||
        (e.note ?? '').toLowerCase().includes(needle) ||
        meta(e.category).label.toLowerCase().includes(needle)),
  );
  const groups = groupByDay(shown);
  const filtered = !!category || !!needle;
  // Keep the chosen chip even when it has no spending in the new period.
  const chips = totals.map((t) => t.category);
  if (category && !chips.includes(category)) chips.push(category);

  return (
    <Screen
      title="Expenses"
      titleAccessory={
        <View style={styles.titleActions}>
          <CircleButton
            label="Import bank messages"
            icon={{ ios: 'tray.and.arrow.down', android: 'download' }}
            onPress={() => router.push('/import')}
          />
          <AddExpenseButton />
        </View>
      }>
      <View style={styles.periodRow}>
        <PeriodMenu
          period={period}
          years={yearsWithSpending(items)}
          totalFor={(p) => money.format(sumAmounts(inPeriod(items, p)))}
          onChange={setPeriod}
        />
      </View>

      <Section>
        <View style={styles.summaryTop}>
          <ThemedText type="caption" themeColor="textSecondary">
            Spent in {periodLabel(period)}
          </ThemedText>
          {delta !== null ? (
            <View
              style={[
                styles.delta,
                { backgroundColor: delta > 0 ? `${Brand.negative}1F` : `${Brand.positive}1F` },
              ]}
              accessibilityLabel={`${Math.abs(Math.round(delta * 100))} percent ${delta > 0 ? 'more' : 'less'} than ${previousLabel}`}>
              <Icon
                name={
                  delta > 0
                    ? { ios: 'arrow.up.right', android: 'trending_up' }
                    : { ios: 'arrow.down.right', android: 'trending_down' }
                }
                size={11}
                color={delta > 0 ? Brand.negative : Brand.positive}
              />
              <ThemedText
                type="caption"
                style={[styles.tabular, { color: delta > 0 ? Brand.negative : Brand.positive }]}>
                {Math.abs(Math.round(delta * 100))}% vs {previousLabel}
              </ThemedText>
            </View>
          ) : null}
        </View>
        <Amount
          text={money.format(total)}
          style={compact ? styles.totalCompact : styles.total}
          decimalsStyle={styles.decimals}
        />

        {segments.length ? (
          <>
            <TickBar segments={segments} height={22} track={theme.backgroundSelected} />
            <View style={styles.legend}>
              {segments.map((s) => (
                <View key={s.key} style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: s.color }]} />
                  <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                    {s.label} {Math.round(s.share * 100)}%
                  </ThemedText>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <View style={[styles.stats, { borderTopColor: theme.separator }]}>
          <Stat label="Expenses" value={String(inRange.length)} />
          <Stat label="Per day" value={money.format(days ? total / days : 0)} />
          <Stat label="Largest" value={money.format(largest)} />
        </View>
      </Section>

      {ready && items.length === 0 ? (
        <Section style={styles.empty}>
          <Icon
            name={{ ios: 'wallet.bifold', android: 'wallet' }}
            size={32}
            color={theme.textSecondary}
          />
          <ThemedText type="headline">No expenses yet</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            Add what you spend, or import bank alerts, to see where your money goes.
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/expense')}
            style={({ pressed }) => [
              styles.cta,
              { backgroundColor: theme.text },
              pressed && styles.pressed,
            ]}>
            <Icon name={{ ios: 'plus', android: 'add' }} size={16} color={theme.background} />
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              Add Expense
            </ThemedText>
          </Pressable>
        </Section>
      ) : (
        <>
          <View style={[styles.search, { backgroundColor: theme.backgroundElement }]}>
            <Icon
              name={{ ios: 'magnifyingglass', android: 'search' }}
              size={16}
              color={theme.textSecondary}
            />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search expenses"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Search expenses"
              returnKeyType="search"
              autoCorrect={false}
              style={[styles.searchInput, { color: theme.text }]}
            />
            {query ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setQuery('')}
                hitSlop={12}>
                <Icon
                  name={{ ios: 'xmark.circle.fill', android: 'cancel' }}
                  size={18}
                  color={theme.textSecondary}
                />
              </Pressable>
            ) : null}
          </View>

          {chips.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}>
              {[null, ...chips].map((c) => {
                const selected = c === category;
                const info = c ? meta(c) : null;
                return (
                  <Pressable
                    key={c ?? 'all'}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setCategory(selected ? null : c)}
                    style={[
                      styles.chip,
                      { backgroundColor: selected ? theme.text : theme.backgroundElement },
                    ]}>
                    {info ? (
                      <Icon
                        name={info.icon}
                        size={14}
                        color={selected ? theme.background : info.color}
                      />
                    ) : null}
                    <ThemedText
                      type="smallBold"
                      style={{ color: selected ? theme.background : theme.text }}>
                      {info?.label ?? 'All'}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {filtered && shown.length ? (
            <ThemedText type="caption" themeColor="textSecondary" style={styles.resultLine}>
              {shown.length} {shown.length === 1 ? 'expense' : 'expenses'} ·{' '}
              {money.format(sumAmounts(shown))}
            </ThemedText>
          ) : null}

          {groups.length ? (
            groups.map((group) => (
              <View key={group.key} style={styles.day}>
                <View style={styles.dayHeader}>
                  <ThemedText type="smallBold">{relativeDay(group.date)}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary" style={styles.tabular}>
                    {money.format(group.total)}
                  </ThemedText>
                </View>
                <Section style={styles.dayCard}>
                  {group.items.map((expense) => (
                    <ExpenseRow key={expense.id} expense={expense} showDay={false} />
                  ))}
                </Section>
              </View>
            ))
          ) : ready ? (
            <View style={styles.noResults}>
              <Icon
                name={{ ios: 'tray', android: 'inbox' }}
                size={28}
                color={theme.textSecondary}
              />
              <ThemedText themeColor="textSecondary" style={styles.center}>
                {needle
                  ? `Nothing matches “${query.trim()}”.`
                  : `No ${category ? `${meta(category).label.toLowerCase()} ` : ''}expenses in ${periodLabel(period)}.`}
              </ThemedText>
              {filtered ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setQuery('');
                    setCategory(null);
                  }}
                  hitSlop={12}>
                  <ThemedText type="smallBold" style={{ color: theme.tint }}>
                    Clear filters
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
        {label}
      </ThemedText>
      <ThemedText
        type="smallBold"
        style={styles.tabular}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  titleActions: { flexDirection: 'row', gap: Spacing.two },
  periodRow: { flexDirection: 'row', marginTop: -Spacing.two },
  summaryTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginBottom: -Spacing.two,
  },
  delta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  total: { fontSize: 40, lineHeight: 48, fontWeight: 700, letterSpacing: -0.8 },
  totalCompact: { fontSize: 32, lineHeight: 40, fontWeight: 700, letterSpacing: -0.6 },
  decimals: { fontSize: 22 },
  tabular: { fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: Spacing.one },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, maxWidth: '100%' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stats: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stat: { flex: 1, minWidth: 0, gap: Spacing.half },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 17, padding: 0, outlineWidth: 0 },
  chips: { gap: Spacing.two },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch - Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  resultLine: { paddingHorizontal: Spacing.one },
  day: { gap: Spacing.two },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: Spacing.one,
  },
  dayCard: { gap: Spacing.two, paddingVertical: Spacing.two + Spacing.one },
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.five },
  noResults: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.five },
  center: { textAlign: 'center' },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.7 },
});
