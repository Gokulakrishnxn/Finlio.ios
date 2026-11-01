import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Spacing } from '@/constants/theme';
import { holdings } from '@/data/mock';
import { formatMoney, formatPercent } from '@/lib/format';
import { portfolio } from '@/lib/insights';

// Gain/loss is shown with a sign and an arrow as well as color, so it
// never relies on color alone (HIG: Accessibility).
function Change({ ratio }: { ratio: number }) {
  const up = ratio >= 0;
  return (
    <ThemedText type="caption" style={{ color: up ? Brand.positive : Brand.negative, fontWeight: 600 }}>
      {up ? '▲' : '▼'} {formatPercent(ratio)}
    </ThemedText>
  );
}

export default function StocksScreen() {
  const summary = portfolio(holdings);

  return (
    <Screen title="Stocks" subtitle="Your portfolio at a glance.">
      <Section>
        <View style={styles.summary}>
          <ThemedText type="caption" themeColor="textSecondary">
            Portfolio value
          </ThemedText>
          <ThemedText type="money">{formatMoney(summary.value, 'USD')}</ThemedText>
          <View style={styles.inline}>
            <ThemedText type="caption" themeColor="textSecondary">
              Today {formatMoney(summary.dayChange, 'USD')}
            </ThemedText>
            <Change ratio={summary.dayChangeRatio} />
          </View>
        </View>
      </Section>

      <Section title="Holdings">
        {holdings.map((h) => (
          <View
            key={h.symbol}
            style={styles.row}
            accessible
            accessibilityLabel={`${h.name}, ${h.shares} shares, ${formatMoney(h.price, 'USD')}, ${formatPercent(h.change)} today`}>
            <View style={styles.flex}>
              <ThemedText type="smallBold">{h.symbol}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {h.name} · {h.shares} shares
              </ThemedText>
            </View>
            <View style={styles.end}>
              <ThemedText type="smallBold" style={styles.num}>
                {formatMoney(h.price, 'USD')}
              </ThemedText>
              <Change ratio={h.change} />
            </View>
          </View>
        ))}
      </Section>

      <ThemedText type="caption" themeColor="textSecondary" style={styles.note}>
        Sample prices. Finlio shows market data for tracking only and does not give investment advice.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: Spacing.one },
  inline: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: MinTouch, gap: Spacing.three },
  flex: { flex: 1, gap: Spacing.half },
  end: { alignItems: 'flex-end', gap: Spacing.half },
  num: { fontVariant: ['tabular-nums'] },
  note: { paddingHorizontal: Spacing.two },
});
