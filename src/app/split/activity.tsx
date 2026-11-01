import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GPayLogo } from '@/components/gpay-logo';
import { Icon } from '@/components/icon';
import { ActivityCard, MemberAvatar } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useSplit } from '@/data/split-store';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { formatTime, relativeDay } from '@/lib/format';
import {
  groupKinds,
  type Member,
  type Settlement,
  type SplitExpense,
  type SplitGroup,
} from '@/lib/split';

const close = () => (router.canGoBack() ? router.back() : router.replace('/split'));
const openGroup = (id: string) => router.push({ pathname: '/split/[id]', params: { id } });
const nameOf = (m: Member | undefined) => (m ? (m.me ? 'You' : m.name) : 'Someone');

type Item =
  | { type: 'expense'; group: SplitGroup; expense: SplitExpense; date: string }
  | { type: 'payment'; group: SplitGroup; payment: Settlement; date: string };

type Show = 'all' | 'expense' | 'payment';
const shows: [Show, string][] = [
  ['all', 'All'],
  ['expense', 'Expenses'],
  ['payment', 'Payments'],
];

/** Everything that happened across split bills, newest first, grouped by day. */
export default function SplitActivityScreen() {
  const theme = useTheme();
  const money = useMoney();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { ready, groups } = useSplit();
  const [bill, setBill] = useState<string | null>(null);
  const [show, setShow] = useState<Show>('all');

  const items: Item[] = groups
    .filter((g) => !bill || g.id === bill)
    .flatMap((group) => [
      ...group.expenses.map((expense): Item => ({
        type: 'expense',
        group,
        expense,
        date: expense.date,
      })),
      ...group.settlements.map((payment): Item => ({
        type: 'payment',
        group,
        payment,
        date: payment.date,
      })),
    ])
    .filter((item) => show === 'all' || item.type === show)
    .sort((a, b) => b.date.localeCompare(a.date));

  // Group by local day, keeping the newest-first order.
  const days: { key: string; date: string; items: Item[] }[] = [];
  for (const item of items) {
    const d = new Date(item.date);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const last = days[days.length - 1];
    if (last?.key === key) last.items.push(item);
    else days.push({ key, date: item.date, items: [item] });
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: insets.top + (Platform.OS === 'web' ? Spacing.three : Spacing.one) },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={close}
          style={styles.toolbarButton}>
          <Icon
            name={{ ios: 'chevron.left', android: 'arrow_back' }}
            size={20}
            color={theme.text}
          />
        </Pressable>
        <ThemedText type="headline" accessibilityRole="header" style={styles.title}>
          Activity
        </ThemedText>
        <View style={styles.toolbarButton} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          sides,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}>
        <View style={[styles.segment, { backgroundColor: theme.backgroundElement }]}>
          {shows.map(([value, label]) => {
            const selected = value === show;
            return (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setShow(value)}
                style={[styles.segmentItem, selected && { backgroundColor: theme.text }]}>
                <ThemedText
                  type="smallBold"
                  style={{ color: selected ? theme.background : theme.textSecondary }}>
                  {label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        {groups.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}>
            {[null, ...groups].map((g) => {
              const selected = (g?.id ?? null) === bill;
              return (
                <Pressable
                  key={g?.id ?? 'all'}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setBill(g?.id ?? null)}
                  style={[
                    styles.chip,
                    { backgroundColor: selected ? theme.text : theme.backgroundElement },
                  ]}>
                  <ThemedText
                    type="smallBold"
                    numberOfLines={1}
                    style={{ color: selected ? theme.background : theme.text }}>
                    {g ? `${groupKinds[g.kind].emoji} ${g.name}` : 'All bills'}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {days.length ? (
          days.map((day) => (
            <View key={day.key} style={styles.day}>
              <ThemedText type="smallBold" themeColor="textSecondary" style={styles.dayLabel}>
                {relativeDay(day.date)}
              </ThemedText>
              {day.items.map((item) =>
                item.type === 'expense' ? (
                  <ActivityCard
                    key={item.expense.id}
                    group={item.group}
                    expense={item.expense}
                    format={money.format}
                    showGroup
                    onPress={() => openGroup(item.group.id)}
                  />
                ) : (
                  <PaymentRow
                    key={item.payment.id}
                    group={item.group}
                    payment={item.payment}
                    amount={money.format(item.payment.amount)}
                  />
                ),
              )}
            </View>
          ))
        ) : ready ? (
          <View style={styles.empty}>
            <Icon name={{ ios: 'tray', android: 'inbox' }} size={32} color={theme.textSecondary} />
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {show === 'payment'
                ? 'No payments yet. Settle up from a bill to see them here.'
                : 'Nothing here yet. Add an expense to a bill to get started.'}
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function PaymentRow({
  group,
  payment,
  amount,
}: {
  group: SplitGroup;
  payment: Settlement;
  amount: string;
}) {
  const theme = useTheme();
  const from = group.members.find((m) => m.id === payment.from);
  const to = group.members.find((m) => m.id === payment.to);
  const gpay = payment.method === 'gpay';
  const how = gpay ? 'Google Pay' : payment.method === 'cash' ? 'Cash / other' : 'Paid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nameOf(from)} paid ${to?.me ? 'you' : nameOf(to)} ${amount} with ${how}, ${group.name}`}
      onPress={() => openGroup(group.id)}
      style={({ pressed }) => [
        styles.payment,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      {from ? <MemberAvatar member={from} size={36} /> : null}
      <View style={styles.flex}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {nameOf(from)} paid {to?.me ? 'you' : nameOf(to)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
          {groupKinds[group.kind].emoji} {group.name} · {formatTime(payment.date)}
        </ThemedText>
      </View>
      <View style={styles.paymentEnd}>
        <ThemedText type="smallBold" style={[styles.tabular, { color: Brand.positive }]}>
          {amount}
        </ThemedText>
        {gpay ? (
          <View style={styles.logo}>
            <GPayLogo height={10} />
          </View>
        ) : (
          <ThemedText type="caption" themeColor="textSecondary">
            {how}
          </ThemedText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  toolbar: { flexDirection: 'row', alignItems: 'center', ...sheetColumn },
  toolbarButton: { minWidth: MinTouch, minHeight: MinTouch, justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center' },
  content: { ...sheetColumn, gap: Spacing.three, paddingTop: Spacing.two },
  segment: { flexDirection: 'row', padding: Spacing.one, borderRadius: Radius.pill },
  segmentItem: {
    flex: 1,
    minHeight: MinTouch - Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { gap: Spacing.two },
  chip: {
    minHeight: MinTouch - Spacing.one,
    maxWidth: 220,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
  day: { gap: Spacing.two },
  dayLabel: { paddingHorizontal: Spacing.one, paddingTop: Spacing.one },
  payment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.section,
    borderCurve: 'continuous',
  },
  paymentEnd: { alignItems: 'flex-end', gap: Spacing.one },
  logo: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    backgroundColor: '#FFFFFF',
  },
  tabular: { fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.six },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
