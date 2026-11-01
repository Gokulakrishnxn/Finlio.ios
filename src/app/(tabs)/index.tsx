import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { BalanceCard } from '@/components/balance-card';
import { ExpenseRow } from '@/components/expense-row';
import type { IconName } from '@/components/icon';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { StreakBadge } from '@/components/streak-badge';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAccount } from '@/data/account-store';
import { useExpenses } from '@/data/expenses-store';
import { useSplit } from '@/data/split-store';
import { cards } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { sumAmounts } from '@/lib/insights';

const quickActions: { label: string; icon: IconName; onPress: () => void }[] = [
  { label: 'Expense', icon: { ios: 'wallet.bifold', android: 'wallet' }, onPress: () => router.push('/expense') },
  { label: 'Split', icon: { ios: 'person.2', android: 'group' }, onPress: () => router.push('/split/new') },
  { label: 'Import', icon: { ios: 'tray.and.arrow.down', android: 'download' }, onPress: () => router.push('/import') },
  { label: 'Analytics', icon: { ios: 'chart.bar', android: 'bar_chart' }, onPress: () => router.navigate('/analytics') },
];

export default function HomeScreen() {
  const theme = useTheme();
  const { items } = useExpenses();
  const { groups } = useSplit();
  const profile = useAccount().profile;
  const firstName = profile.name.split(' ')[0];
  const { width, fontScale } = useWindowDimensions();
  const compactActions = width < 360 || fontScale > 1.3;

  return (
    <Screen
      header={
        <View style={styles.header}>
          <View style={styles.toolbar}>
            <StreakBadge />
          </View>
          <View
            style={styles.greeting}
            accessibilityRole="header"
            accessibilityLabel={`Hello ${firstName}!`}>
            <ThemedText type="title">Hello</ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${profile.name} profile`}
              onPress={() => router.push('/profile')}
              hitSlop={8}>
              <Avatar name={profile.name} uri={profile.photoUri} size={36} />
            </Pressable>
            <ThemedText type="title" numberOfLines={1} style={styles.greetingName}>
              {firstName}!
            </ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Let&apos;s save your money.
          </ThemedText>
        </View>
      }>
      <BalanceCard
        primary={cards[0]}
        total={sumAmounts(items)}
        splits={groups.length}
        onAddExpense={() => router.push('/expense')}
        onSplit={() => router.navigate('/split')}
      />

      <Section style={[styles.actions, compactActions && styles.actionsCompact]}>
        {quickActions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            onPress={action.onPress}
            style={({ pressed }) => [styles.action, compactActions && styles.actionCompact, pressed && { opacity: 0.6 }]}>
            <View style={[styles.actionIcon, { backgroundColor: theme.backgroundSelected }]}>
              <Icon name={action.icon} size={20} color={theme.text} />
            </View>
            <ThemedText type="caption" style={styles.actionLabel}>{action.label}</ThemedText>
          </Pressable>
        ))}
      </Section>

      <Section
        title="Manage Expenses"
        action="View All"
        onAction={() => router.navigate('/expenses')}>
        {items.slice(0, 5).map((expense) => (
          <ExpenseRow key={expense.id} expense={expense} />
        ))}
        {items.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            No expenses yet. Use Add expenses on the card.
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
    justifyContent: 'flex-end',
    marginBottom: Spacing.four,
  },
  greeting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  greetingName: { flexShrink: 1 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.four,
  },
  actionsCompact: { flexWrap: 'wrap', rowGap: Spacing.four },
  action: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: Spacing.two,
  },
  actionCompact: { flex: 0, width: '50%' },
  actionLabel: { textAlign: 'center' },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
