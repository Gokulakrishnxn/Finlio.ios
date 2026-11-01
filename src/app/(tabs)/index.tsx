import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AddExpenseButton } from '@/components/add-expense-button';
import { BalanceCard } from '@/components/balance-card';
import { ExpenseRow } from '@/components/expense-row';
import type { IconName } from '@/components/icon';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Avatar, CircleButton, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useExpenses } from '@/data/expenses-store';
import { cards, user } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';

const quickActions: { label: string; icon: IconName }[] = [
  { label: 'Send', icon: { ios: 'arrow.up.right', android: 'north_east' } },
  { label: 'Request', icon: { ios: 'arrow.down.left', android: 'south_west' } },
  { label: 'Top Up', icon: { ios: 'creditcard', android: 'credit_card' } },
  { label: 'More', icon: { ios: 'ellipsis', android: 'more_horiz' } },
];

export default function HomeScreen() {
  const theme = useTheme();
  const { items } = useExpenses();

  return (
    <Screen
      header={
        <View style={styles.header}>
          <View style={styles.toolbar}>
            <CircleButton label="Menu" icon={{ ios: 'line.3.horizontal', android: 'menu' }} />
            <View style={styles.toolbarEnd}>
              <CircleButton label="Notifications" icon={{ ios: 'bell', android: 'notifications' }} />
              <Avatar initials={user.initials} />
            </View>
          </View>
          <ThemedText type="title" accessibilityRole="header">
            Hello {user.firstName}!
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Let&apos;s save your money.
          </ThemedText>
        </View>
      }>
      <BalanceCard primary={cards[0]} back={cards[1]} />

      <Section style={styles.actions}>
        {quickActions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
            <View style={[styles.actionIcon, { backgroundColor: theme.backgroundSelected }]}>
              <Icon name={action.icon} size={20} color={theme.text} />
            </View>
            <ThemedText type="caption">{action.label}</ThemedText>
          </Pressable>
        ))}
      </Section>

      <Section
        title="Manage Expenses"
        action="View All"
        onAction={() => router.navigate('/expenses')}
        accessory={<AddExpenseButton size={32} />}>
        {items.slice(0, 5).map((expense) => (
          <ExpenseRow key={expense.id} expense={expense} />
        ))}
        {items.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            No expenses yet. Tap + to add one.
          </ThemedText>
        ) : null}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.one,
    paddingBottom: Spacing.two,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.four,
  },
  toolbarEnd: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: Spacing.four,
  },
  action: {
    alignItems: 'center',
    gap: Spacing.two,
    minWidth: 64,
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
