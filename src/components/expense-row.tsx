import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
// Gesture Handler's Pressable yields to the swipe, so a drag never counts as a tap.
import { Pressable as GesturePressable } from 'react-native-gesture-handler';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { deleteExpense } from '@/data/expenses-store';
import { CategoryMeta, type Expense } from '@/data/mock';
import { useMoney } from '@/hooks/use-money';
import { useTheme } from '@/hooks/use-theme';
import { formatDay, formatTime } from '@/lib/format';

/** Tap to edit; swipe left to reveal Delete (HIG: swipe actions). */
export function ExpenseRow({ expense }: { expense: Expense }) {
  const theme = useTheme();
  const money = useMoney();
  const meta = CategoryMeta[expense.category];
  const amount = money.format(expense.amount);
  const remove = () => deleteExpense(expense.id);

  return (
    <Swipeable
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={() => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Delete ${expense.title}`}
          onPress={remove}
          style={styles.deleteAction}>
          <Icon name={{ ios: 'trash', android: 'delete' }} size={18} color="#FFFFFF" />
        </Pressable>
      )}>
      <GesturePressable
        accessibilityRole="button"
        accessibilityLabel={`${expense.title}, ${amount}, ${formatDay(expense.date)}`}
        accessibilityHint="Opens the expense to edit it"
        // VoiceOver users can't swipe a row, so offer Delete as an action.
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && remove()}
        onPress={() => router.push({ pathname: '/expense', params: { id: expense.id } })}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: theme.backgroundElement },
          pressed && styles.pressed,
        ]}>
        <View style={[styles.icon, { backgroundColor: theme.backgroundSelected }]}>
          <Icon name={meta.icon} size={18} color={theme.text} />
        </View>
        <View style={styles.text}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {expense.title}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {formatTime(expense.date)} · {formatDay(expense.date)}
          </ThemedText>
        </View>
        <ThemedText type="smallBold" style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
          {amount}
        </ThemedText>
      </GesturePressable>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouch,
  },
  pressed: { opacity: 0.6 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  amount: {
    fontVariant: ['tabular-nums'],
    maxWidth: '45%',
    flexShrink: 1,
  },
  deleteAction: {
    width: 64,
    marginLeft: Spacing.two,
    borderRadius: Radius.section,
    backgroundColor: Brand.negative,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
