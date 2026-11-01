import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  Amount,
  Gauge,
  MonthStrip,
  TickBar,
  TrendChart,
  monthLong,
  mono,
  periodLabel,
} from '@/components/analytics';
import { Icon } from '@/components/icon';
import { PeriodMenu } from '@/components/period-menu';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, Radius, Spacing } from '@/constants/theme';
import { useExpenses } from '@/data/expenses-store';
import { useCategories } from '@/data/category-store';
import type { Category } from '@/data/mock';
import { useMoney } from '@/hooks/use-money';
import { ForcedColorScheme, useTheme } from '@/hooks/use-theme';
import {
  change,
  currentPeriod,
  daysElapsed,
  inPeriod,
  monthlyTotals,
  previousPeriod,
  selectableMonths,
  sumAmounts,
  topCategories,
  totalsByCategory,
  yearsWithSpending,
  type Period,
} from '@/lib/insights';

const OTHERS_COLOR = '#6B6F76';
/** From here (iPad, landscape, desktop) the cards sit in two columns. */
const TWO_COLUMNS = 720;
/** Below this (iPhone SE, small Androids) the big totals step down a size. */
const COMPACT = 360;

export default function AnalyticsScreen() {
  const theme = useTheme();
  const money = useMoney();
  const { width } = useWindowDimensions();
  const { items } = useExpenses();
  const { meta } = useCategories();
  const [period, setPeriod] = useState<Period>(() => currentPeriod());

  const expenses = inPeriod(items, period);
  const total = sumAmounts(expenses);
  const totals = totalsByCategory(expenses);
  const { top, others } = topCategories(totals, 4);
  const legend = [
    ...top.map((t) => ({
      key: t.category,
      label: meta(t.category).label,
      color: meta(t.category).color,
      total: t.total,
      share: t.share,
    })),
    ...(others ? [{ key: 'others', label: 'Others', color: OTHERS_COLOR, ...others }] : []),
  ];

  const previous = previousPeriod(period);
  // Nothing spent yet: a "-100%" badge would just be noise.
  const delta = total ? change(total, sumAmounts(inPeriod(items, previous))) : null;
  const days = daysElapsed(period);
  const dailyAverage = days ? total / days : 0;
  const yearTotals = monthlyTotals(items, period.year);
  const months = selectableMonths(period.year);
  const busiest = yearTotals.indexOf(Math.max(...yearTotals));
  // The category sheet opens on the same period; the user can change it there.
  const openCategory = (category?: Category) =>
    router.push({
      pathname: '/category',
      params: {
        year: String(period.year),
        month: period.month === null ? 'year' : String(period.month),
        ...(category ? { category } : {}),
      },
    });
  const periodName = period.month === null ? `${period.year}` : monthLong[period.month];

  // Hero: always dark, like a statement card.
  const heroCard = (
    <ForcedColorScheme value="dark">
      <TotalCard
        label={periodLabel(period).toUpperCase()}
        total={money.format(total)}
        delta={delta}
        compareTo={previous.month === null ? `${previous.year}` : monthLong[previous.month]}
        legend={legend.map((l) => ({ ...l, amount: money.format(l.total) }))}
        empty={`No spending in ${periodName} yet.`}
        compact={width < COMPACT}
      />
    </ForcedColorScheme>
  );

  const mixCard = (
    <Section>
      <View style={styles.gaugeBox}>
        <ThemedText type="headline">Spending Mix</ThemedText>
        <Gauge segments={legend.map((l) => ({ color: l.color, share: l.share }))}>
          <Amount
            text={money.format(dailyAverage)}
            style={styles.gaugeAmount}
            decimalsStyle={styles.gaugeDecimals}
          />
          <ThemedText type="caption" themeColor="textSecondary">
            Daily average
          </ThemedText>
        </Gauge>
      </View>
      <MonthStrip period={period} months={months} onChange={setPeriod} />
    </Section>
  );

  const trendCard = (
    <Section title={`${period.year} by Month`}>
      <TrendChart
        totals={yearTotals}
        selected={period.month}
        available={months}
        onSelect={(month) => setPeriod({ year: period.year, month })}
        format={money.format}
      />
      {yearTotals[busiest] > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {monthLong[busiest]} was your biggest month at {money.format(yearTotals[busiest])}. You
          spent {money.format(sumAmounts(inPeriod(items, { year: period.year, month: null })))} in{' '}
          {period.year}.
        </ThemedText>
      ) : null}
    </Section>
  );

  const categoryCard = totals.length ? (
    <Section title="By Category" action="See All" onAction={() => openCategory()}>
      {totals.map((t) => {
        const info = meta(t.category);
        const percent = Math.round(t.share * 100);
        return (
          <Pressable
            key={t.category}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${info.label}, ${money.format(t.total)}, ${percent} percent`}
            accessibilityHint="Shows every expense in this category"
            onPress={() => openCategory(t.category)}>
            <View style={[styles.rowIcon, { backgroundColor: theme.backgroundSelected }]}>
              <Icon name={info.icon} size={16} color={info.color} />
            </View>
            <View style={styles.flex}>
              <View style={styles.labels}>
                <ThemedText type="smallBold" style={styles.flex} numberOfLines={1}>
                  {info.label}
                  <ThemedText type="small" themeColor="textSecondary">
                    {'  '}
                    {percent}%
                  </ThemedText>
                </ThemedText>
                <Amount text={money.format(t.total)} style={styles.rowAmount} />
              </View>
              <TickBar
                segments={[{ color: info.color, share: t.share }]}
                height={14}
                track={theme.backgroundSelected}
              />
            </View>
            <Icon
              name={{ ios: 'chevron.right', android: 'chevron_right' }}
              size={14}
              color={theme.textSecondary}
            />
          </Pressable>
        );
      })}
    </Section>
  ) : null;

  return (
    <Screen
      title="Analytics"
      titleAccessory={
        <PeriodMenu
          period={period}
          years={yearsWithSpending(items)}
          totalFor={(p) => money.format(sumAmounts(inPeriod(items, p)))}
          onChange={setPeriod}
        />
      }>
      {width >= TWO_COLUMNS ? (
        <View style={styles.columns}>
          <View style={styles.column}>
            {heroCard}
            {trendCard}
          </View>
          <View style={styles.column}>
            {mixCard}
            {categoryCard}
          </View>
        </View>
      ) : (
        <>
          {heroCard}
          {mixCard}
          {trendCard}
          {categoryCard}
        </>
      )}
    </Screen>
  );
}

function TotalCard({
  label,
  total,
  delta,
  compareTo,
  legend,
  empty,
  compact,
}: {
  label: string;
  total: string;
  delta: number | null;
  compareTo: string;
  legend: {
    key: string;
    label: string;
    color: string;
    share: number;
    amount: string;
  }[];
  empty: string;
  compact: boolean;
}) {
  const theme = useTheme();
  const up = delta !== null && delta > 0;
  return (
    <View style={[styles.hero, compact && styles.heroCompact, { borderColor: theme.separator }]}>
      <View style={styles.heroTop}>
        <ThemedText type="caption" themeColor="textSecondary" style={[mono, styles.kicker]}>
          TOTAL SPENDING
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" style={[mono, styles.kicker]}>
          {label}
        </ThemedText>
      </View>

      <View style={styles.heroAmountRow}>
        <Amount
          text={total}
          style={compact ? styles.heroAmountCompact : styles.heroAmount}
          decimalsStyle={compact ? styles.heroDecimalsCompact : styles.heroDecimals}
        />
        {delta !== null ? (
          <View
            style={styles.delta}
            accessible
            accessibilityLabel={`${up ? 'Up' : 'Down'} ${Math.round(Math.abs(delta) * 100)} percent on ${compareTo}`}>
            <View style={styles.deltaRow}>
              <Icon
                name={
                  up
                    ? { ios: 'arrow.up.right', android: 'trending_up' }
                    : { ios: 'arrow.down.right', android: 'trending_down' }
                }
                size={14}
                color={up ? Brand.negative : Brand.positive}
              />
              <ThemedText
                style={[styles.deltaValue, { color: up ? Brand.negative : Brand.positive }]}>
                {Math.round(Math.abs(delta) * 100)}%
              </ThemedText>
            </View>
            <ThemedText type="caption" themeColor="textSecondary">
              vs {compareTo}
            </ThemedText>
          </View>
        ) : null}
      </View>

      <TickBar
        segments={legend.map((l) => ({ color: l.color, share: l.share }))}
        height={24}
        track={theme.backgroundSelected}
      />

      {legend.length ? (
        <View style={styles.legend}>
          {legend.map((l) => (
            <View key={l.key} style={styles.legendRow}>
              <View style={[styles.legendMark, { backgroundColor: l.color }]} />
              <ThemedText style={[mono, styles.legendLabel]} numberOfLines={1}>
                {l.label}
              </ThemedText>
              <Amount text={l.amount} style={{ ...mono, ...styles.legendAmount }} />
            </View>
          ))}
        </View>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          {empty}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  column: { flex: 1, minWidth: 0, gap: Spacing.three },
  hero: {
    backgroundColor: '#0E0E10',
    borderRadius: Radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  heroCompact: { padding: Spacing.three },
  heroTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  kicker: { letterSpacing: 1.5 },
  heroAmountRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  heroAmount: {
    fontSize: 44,
    lineHeight: 52,
    fontWeight: 500,
    letterSpacing: -1,
    flexShrink: 1,
  },
  heroAmountCompact: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: 500,
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  heroDecimals: { fontSize: 24 },
  heroDecimalsCompact: { fontSize: 20 },
  delta: { alignItems: 'flex-end', paddingBottom: Spacing.one },
  deltaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.half },
  deltaValue: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 500,
    fontVariant: ['tabular-nums'],
  },
  legend: { gap: Spacing.two, paddingTop: Spacing.one },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  legendMark: { width: 4, height: 16, borderRadius: 2 },
  legendLabel: { flex: 1, fontSize: 15 },
  legendAmount: { fontSize: 15, fontWeight: 600 },
  gaugeBox: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingTop: Spacing.one,
  },
  gaugeAmount: { fontSize: 30, lineHeight: 36, fontWeight: 600 },
  gaugeDecimals: { fontSize: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labels: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  pressed: { opacity: 0.6 },
  rowAmount: { fontSize: 15, fontWeight: 600 },
});
