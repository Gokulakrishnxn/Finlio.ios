import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import type { PaymentCard } from '@/data/mock';
import { useMoney } from '@/hooks/use-money';
import { useTheme } from '@/hooks/use-theme';

const CUTOUT = 8;

/** The balance card, with an "Add Card" pill in a notch cut from its corner. */
export function BalanceCard({
  primary,
  onAddCard,
}: {
  primary: PaymentCard;
  onAddCard?: () => void;
}) {
  const theme = useTheme();
  const money = useMoney();
  const masked = (last4: string) => `•••• •••• •••• ${last4}`;

  return (
    <View>
      <View
        style={[styles.card, { backgroundColor: primary.color }]}
        accessible
        accessibilityLabel={`Balance ${money.format(primary.balance)}, card ending in ${primary.last4}, expires ${primary.expiry}, ${primary.holder}`}>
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
              {money.format(primary.balance)}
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
});
