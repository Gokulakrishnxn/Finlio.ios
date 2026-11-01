import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AddExpenseButton } from '@/components/add-expense-button';
import { ExpenseRow } from '@/components/expense-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useExpenses } from '@/data/expenses-store';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney } from '@/lib/format';
import { inMonth, sumAmounts } from '@/lib/insights';

export default function ExpensesScreen() {
  const theme = useTheme();
  const { ready, items } = useExpenses();
  const month = inMonth(items);

  return (
    <Screen
      title="Expenses"
      subtitle="Everything you spent this month."
      titleAccessory={<AddExpenseButton />}>
      <Section>
        <View style={styles.summary}>
          <ThemedText type="caption" themeColor="textSecondary">
            Spent this month
          </ThemedText>
          <ThemedText type="money">{formatMoney(sumAmounts(month))}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {month.length} {month.length === 1 ? 'transaction' : 'transactions'}
          </ThemedText>
        </View>
      </Section>

      {ready && items.length === 0 ? (
        <Section style={styles.empty}>
          <ThemedText type="headline">No expenses yet</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            Add what you spend to see where your money goes.
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/expense')}
            style={[styles.cta, { backgroundColor: theme.tint }]}>
            <ThemedText type="smallBold" style={styles.ctaText}>
              Add Expense
            </ThemedText>
          </Pressable>
        </Section>
      ) : (
        <Section title="All Transactions">
          {items.map((expense) => (
            <ExpenseRow key={expense.id} expense={expense} />
          ))}
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: Spacing.one },
  empty: { alignItems: 'center', paddingVertical: Spacing.five },
  center: { textAlign: 'center' },
  cta: {
    minHeight: MinTouch,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
  ctaText: { color: '#FFFFFF' },
});
