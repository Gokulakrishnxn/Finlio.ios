import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useExpenses } from '@/data/expenses-store';
import { CategoryMeta } from '@/data/mock';
import { useMoney } from '@/hooks/use-money';
import { useTheme } from '@/hooks/use-theme';
import { categoryLabel, sumAmounts, totalsByCategory } from '@/lib/insights';

export default function AnalyticsScreen() {
  const theme = useTheme();
  const money = useMoney();
  const { items: expenses } = useExpenses();
  const totals = totalsByCategory(expenses);
  const top = totals[0];

  return (
    <Screen title="Analytics" subtitle="Where your money goes.">
      <Section>
        <ThemedText type="caption" themeColor="textSecondary">
          Total spending
        </ThemedText>
        <ThemedText type="money">{money.format(sumAmounts(expenses))}</ThemedText>
        {/* Stacked share bar: one segment per category. */}
        <View style={[styles.stack, { backgroundColor: theme.backgroundSelected }]} accessible={false}>
          {totals.map((t) => (
            <View
              key={t.category}
              style={{ flex: t.share, backgroundColor: CategoryMeta[t.category].color }}
            />
          ))}
        </View>
        {top ? (
          <ThemedText type="small" themeColor="textSecondary">
            {categoryLabel(top.category)} is your biggest expense at {Math.round(top.share * 100)}% of
            spending.
          </ThemedText>
        ) : null}
      </Section>

      <Section title="By Category">
        {totals.map((t) => {
          const meta = CategoryMeta[t.category];
          return (
            <View
              key={t.category}
              style={styles.row}
              accessible
              accessibilityLabel={`${meta.label}, ${money.format(t.total)}, ${Math.round(t.share * 100)} percent`}>
              <View style={[styles.dot, { backgroundColor: meta.color }]}>
                <Icon name={meta.icon} size={14} color="#FFFFFF" />
              </View>
              <View style={styles.flex}>
                <View style={styles.labels}>
                  <ThemedText type="smallBold">{meta.label}</ThemedText>
                  <ThemedText type="smallBold" style={styles.num}>
                    {money.format(t.total)}
                  </ThemedText>
                </View>
                <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
                  <View
                    style={[styles.fill, { width: `${t.share * 100}%`, backgroundColor: meta.color }]}
                  />
                </View>
              </View>
            </View>
          );
        })}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: {
    flexDirection: 'row',
    height: 12,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    gap: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  dot: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: Spacing.two },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  num: { fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: Radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.pill },
});
