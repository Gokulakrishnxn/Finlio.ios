import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { FinlioGhost } from '@/components/finlio-logo';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import type { PaymentCard } from '@/data/mock';
import { useMoney } from '@/hooks/use-money';
import { useTheme } from '@/hooks/use-theme';

const CUTOUT = 8;

/** Spending total, with an add-expense pill in a notch cut from its corner. */
export function BalanceCard({
  primary,
  total,
  splits,
  onAddExpense,
  onSplit,
}: {
  primary: PaymentCard;
  total: number;
  splits: number;
  onAddExpense?: () => void;
  onSplit?: () => void;
}) {
  const theme = useTheme();
  const money = useMoney();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 380 || fontScale > 1.3;
  const addExpense = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add expenses"
      onPress={onAddExpense}
      style={({ pressed }) => [
        styles.addPill,
        { backgroundColor: theme.inverse },
        pressed && { opacity: 0.7 },
      ]}>
      <View style={styles.plus}>
        <Icon name={{ ios: 'plus', android: 'add' }} size={14} color="#0B0B0F" />
      </View>
      <ThemedText type="smallBold" style={{ color: theme.onInverse }}>
        Add expenses
      </ThemedText>
    </Pressable>
  );

  return (
    <View>
      <View
        style={[styles.card, compact && styles.cardCompact, { backgroundColor: primary.color }]}
        accessible
        accessibilityLabel={`Total expenses ${money.format(total)}, ${splits} ${splits === 1 ? 'split' : 'splits'}, expires ${primary.expiry}, ${primary.holder}`}>
        <FinlioGhost size={28} />

        <View style={styles.rowBetween}>
          <View style={styles.balance}>
            <ThemedText type="caption" style={styles.onPurpleMuted}>
              Total Expenses
            </ThemedText>
            <ThemedText type="money" style={styles.onPurple} adjustsFontSizeToFit numberOfLines={1}>
              {money.format(total)}
            </ThemedText>
          </View>
          <View style={styles.side}>
            <View style={styles.expiry}>
              <ThemedText type="caption" style={styles.onPurpleMuted}>
                Exp. Date
              </ThemedText>
              <ThemedText type="headline" style={styles.onPurple}>
                {primary.expiry}
              </ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Split, ${splits}`}
              onPress={onSplit}
              hitSlop={8}
              style={({ pressed }) => [styles.split, pressed && { opacity: 0.7 }]}>
              <ThemedText type="caption" style={styles.onPurpleMuted}>
                Split
              </ThemedText>
              <ThemedText type="headline" style={styles.onPurple}>
                {splits}
              </ThemedText>
            </Pressable>
          </View>
        </View>

        <View style={[styles.holder, compact && styles.holderCompact]}>
          <ThemedText type="caption" style={styles.onPurpleMuted}>
            Name
          </ThemedText>
          <ThemedText type="headline" style={styles.onPurple} numberOfLines={compact ? 2 : 1}>
            {primary.holder}
          </ThemedText>
        </View>

        <View style={compact ? styles.inlineAdd : [styles.notch, { backgroundColor: theme.background }]}>
          {addExpense}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    padding: Spacing.four,
    gap: Spacing.four,
    overflow: 'hidden',
  },
  cardCompact: { padding: Spacing.three, gap: Spacing.three },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  balance: { flex: 1, minWidth: 0 },
  side: { alignItems: 'flex-end', gap: Spacing.three, flexShrink: 0 },
  split: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  expiry: { alignItems: 'flex-end' },
  holder: {
    paddingRight: 176,
  },
  holderCompact: { paddingRight: 0 },
  inlineAdd: { alignSelf: 'flex-end' },
  notch: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    paddingLeft: CUTOUT,
    paddingTop: CUTOUT,
    borderTopLeftRadius: Radius.card,
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.two,
    paddingRight: Spacing.three,
    minHeight: 52,
    borderRadius: Radius.pill,
  },
  plus: {
    width: 30,
    height: 30,
    borderRadius: Radius.pill,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onPurple: { color: '#FFFFFF' },
  onPurpleMuted: { color: 'rgba(255,255,255,0.75)' },
});
