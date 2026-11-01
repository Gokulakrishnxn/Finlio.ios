import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import type { PaymentCard } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney } from '@/lib/format';

const PEEK = 52;
const CUTOUT = 8;

/**
 * Two stacked cards: the back card peeks above the primary one, and an
 * "Add Card" pill sits in a notch cut from the primary card's corner.
 */
export function BalanceCard({
  primary,
  back,
  onAddCard,
}: {
  primary: PaymentCard;
  back?: PaymentCard;
  onAddCard?: () => void;
}) {
  const theme = useTheme();
  const masked = (last4: string) => `•••• •••• •••• ${last4}`;

  return (
    <View>
      {back ? (
        <View
          style={[styles.backCard, { backgroundColor: back.color }]}
          accessibilityLabel={`Card ending in ${back.last4}`}>
          <Icon name={{ ios: 'creditcard.fill', android: 'credit_card' }} size={18} color="#0B0B0F" />
          <ThemedText type="smallBold" style={styles.onYellow}>
            {masked(back.last4)}
          </ThemedText>
        </View>
      ) : null}

      <View
        style={[styles.card, { backgroundColor: primary.color, marginTop: back ? -PEEK + 4 : 0 }]}
        accessible
        accessibilityLabel={`Balance ${formatMoney(primary.balance)}, card ending in ${primary.last4}, expires ${primary.expiry}, ${primary.holder}`}>
        <View style={styles.rowBetween}>
          <Icon name={{ ios: 'apple.logo', android: 'credit_card' }} size={20} color="#FFFFFF" />
          <ThemedText type="smallBold" style={styles.onPurple}>
            {masked(primary.last4)}
          </ThemedText>
        </View>

        <View style={styles.rowBetween}>
          <View>
            <ThemedText type="caption" style={styles.onPurpleMuted}>
              Balance
            </ThemedText>
            <ThemedText type="money" style={styles.onPurple} adjustsFontSizeToFit numberOfLines={1}>
              {formatMoney(primary.balance)}
            </ThemedText>
          </View>
          <View style={styles.alignEnd}>
            <ThemedText type="caption" style={styles.onPurpleMuted}>
              Exp. Date
            </ThemedText>
            <ThemedText type="headline" style={styles.onPurple}>
              {primary.expiry}
            </ThemedText>
          </View>
        </View>

        <View style={styles.holder}>
          <ThemedText type="caption" style={styles.onPurpleMuted}>
            Name
          </ThemedText>
          <ThemedText type="headline" style={styles.onPurple}>
            {primary.holder}
          </ThemedText>
        </View>

        <View style={[styles.notch, { backgroundColor: theme.background }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add card"
            onPress={onAddCard}
            style={({ pressed }) => [
              styles.addPill,
              { backgroundColor: theme.inverse },
              pressed && { opacity: 0.7 },
            ]}>
            <View style={styles.plus}>
              <Icon name={{ ios: 'plus', android: 'add' }} size={14} color="#0B0B0F" />
            </View>
            <ThemedText type="smallBold" style={{ color: theme.onInverse }}>
              Add Card
            </ThemedText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backCard: {
    height: PEEK + Radius.card,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  card: {
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    padding: Spacing.four,
    gap: Spacing.four,
    overflow: 'hidden',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  alignEnd: {
    alignItems: 'flex-end',
  },
  holder: {
    paddingRight: 140,
  },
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
  onYellow: { color: '#0B0B0F', letterSpacing: 1 },
});
