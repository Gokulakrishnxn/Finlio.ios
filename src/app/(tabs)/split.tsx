import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ActivityCard, BillBubbles } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { CircleButton, Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useSplit } from '@/data/split-store';
import { useMoney } from '@/hooks/use-money';
import { useTheme } from '@/hooks/use-theme';
import { balances, groupTotal, isSettled, meIn } from '@/lib/split';

const ACTIVITY_LIMIT = 20;

const openGroup = (id: string) => router.push({ pathname: '/split/[id]', params: { id } });

export default function SplitScreen() {
  const theme = useTheme();
  const money = useMoney();
  const { ready, groups } = useSplit();
  const [filter, setFilter] = useState<string | null>(null);

  const active = groups.filter((g) => g.expenses.length && !isSettled(g));
  let owed = 0;
  let owe = 0;
  for (const group of groups) {
    const me = meIn(group);
    const mine = me ? (balances(group).get(me.id) ?? 0) : 0;
    if (mine > 0) owed += mine;
    else owe -= mine;
  }

  const activity = groups
    .filter((g) => !filter || g.id === filter)
    .flatMap((group) => group.expenses.map((expense) => ({ group, expense })))
    .sort((a, b) => b.expense.date.localeCompare(a.expense.date))
    .slice(0, ACTIVITY_LIMIT);

  return (
    <Screen
      title="Split"
      subtitle="Share costs with friends and settle up."
      titleAccessory={
        <CircleButton
          label="New split bill"
          icon={{ ios: 'plus', android: 'add' }}
          onPress={() => router.push('/split/new')}
        />
      }>
      {!ready ? null : groups.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <Section>
            <View style={[styles.pill, { backgroundColor: theme.backgroundSelected }]}>
              <ThemedText type="caption" themeColor="textSecondary">
                {active.length
                  ? `You have ${active.length} active ${active.length === 1 ? 'bill' : 'bills'}`
                  : 'All bills are settled'}
              </ThemedText>
            </View>
            <BillBubbles
              groups={groups}
              totals={groups.map(groupTotal)}
              format={money.format}
              onPress={(g) => openGroup(g.id)}
            />
            <View style={styles.balances}>
              <Balance label="You are owed" amount={money.format(owed)} color={Brand.positive} />
              <View style={[styles.divider, { backgroundColor: theme.separator }]} />
              <Balance
                label="You owe"
                amount={money.format(owe)}
                color={owe ? Brand.negative : undefined}
              />
            </View>
          </Section>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}>
            {[null, ...groups.map((g) => g.id)].map((id) => {
              const selected = id === filter;
              const name = id ? groups.find((g) => g.id === id)?.name : 'All bills';
              return (
                <Pressable
                  key={id ?? 'all'}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setFilter(id)}
                  onLongPress={id ? () => openGroup(id) : undefined}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? theme.text : 'transparent',
                      borderColor: selected ? theme.text : theme.separator,
                    },
                  ]}>
                  <ThemedText
                    type="small"
                    style={{ color: selected ? theme.background : theme.text }}>
                    {name}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.activityHeader}>
            <ThemedText type="headline" accessibilityRole="header">
              Transactions
            </ThemedText>
            {filter ? (
              <Pressable accessibilityRole="button" onPress={() => openGroup(filter)} hitSlop={12}>
                <ThemedText type="smallBold" style={{ color: theme.tint }}>
                  Open bill
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
          {activity.length ? (
            activity.map(({ group, expense }) => (
              <ActivityCard
                key={expense.id}
                group={group}
                expense={expense}
                format={money.format}
                showGroup={!filter}
                onPress={() => openGroup(group.id)}
              />
            ))
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.center}>
              No expenses yet. Open a bill to add one.
            </ThemedText>
          )}
        </>
      )}
    </Screen>
  );
}

function Balance({ label, amount, color }: { label: string; amount: string; color?: string }) {
  return (
    <View style={styles.balance}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="headline" numberOfLines={1} adjustsFontSizeToFit style={[styles.tabular, styles.balanceAmount, color ? { color } : null]}>
        {amount}
      </ThemedText>
    </View>
  );
}

function EmptyState() {
  const theme = useTheme();
  return (
    <Section>
      <View style={styles.empty}>
        <ThemedText style={styles.emptyEmoji}>🧾</ThemedText>
        <ThemedText type="headline" style={styles.center}>
          Split bills easily
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Trips, flatmates, dinners out. Add who paid, Finlio works out who owes whom and the fewest
          payments to settle up.
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/split/new')}
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: theme.text },
            pressed && styles.pressed,
          ]}>
          <Icon name={{ ios: 'plus', android: 'add' }} size={16} color={theme.background} />
          <ThemedText type="headline" style={{ color: theme.background }}>
            Create split bill
          </ThemedText>
        </Pressable>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  balances: { flexDirection: 'row', alignItems: 'center' },
  balance: { flex: 1, minWidth: 0, alignItems: 'center', gap: Spacing.half },
  balanceAmount: { maxWidth: '100%' },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  tabular: { fontVariant: ['tabular-nums'] },
  chips: { gap: Spacing.two },
  chip: {
    minHeight: MinTouch - Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.two,
  },
  center: { textAlign: 'center' },
  empty: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.four },
  emptyEmoji: { fontSize: 48, lineHeight: 58 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch + Spacing.one,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.7 },
});
