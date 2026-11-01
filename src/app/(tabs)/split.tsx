import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { PaySheet, type PayRequest } from '@/components/pay-sheet';
import { Screen } from '@/components/screen';
import { ActivityCard, AvatarStack, MemberAvatar, groupColor } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { CircleButton, Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useSplit } from '@/data/split-store';
import { useMoney } from '@/hooks/use-money';
import { ForcedColorScheme, useTheme } from '@/hooks/use-theme';
import {
  balances,
  groupKinds,
  groupTotal,
  isSettled,
  meIn,
  myTransfers,
  type SplitGroup,
} from '@/lib/split';

const ACTIVITY_LIMIT = 5;
const INK = '#0B0B0F';

const openGroup = (id: string) => router.push({ pathname: '/split/[id]', params: { id } });
const newBill = () => router.push('/split/new');

/**
 * Split home: where the user stands overall, the payments to make or collect
 * (pay with Google Pay or send a request), their bills, and recent activity.
 */
export default function SplitScreen() {
  const theme = useTheme();
  const money = useMoney();
  const { ready, groups } = useSplit();
  const [paying, setPaying] = useState<PayRequest | null>(null);

  const transfers = myTransfers(groups);
  const owed = transfers.filter((t) => t.owedToMe).reduce((sum, t) => sum + t.amount, 0);
  const owe = transfers.filter((t) => !t.owedToMe).reduce((sum, t) => sum + t.amount, 0);
  const net = owed - owe;

  const activity = groups
    .flatMap((group) => group.expenses.map((expense) => ({ group, expense })))
    .sort((a, b) => b.expense.date.localeCompare(a.expense.date))
    .slice(0, ACTIVITY_LIMIT);
  const active = groups.filter((g) => !isSettled(g) || !g.expenses.length);
  const settled = groups.filter((g) => isSettled(g) && g.expenses.length);

  const member = (group: SplitGroup, id: string) => group.members.find((m) => m.id === id)!;

  return (
    <Screen
      title="Split"
      titleAccessory={
        <CircleButton
          label="New split bill"
          icon={{ ios: 'plus', android: 'add' }}
          onPress={newBill}
        />
      }>
      {!ready ? null : groups.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <ForcedColorScheme value="dark">
            <BalanceCard net={net} owed={owed} owe={owe} format={money.format} />
          </ForcedColorScheme>

          {transfers.length ? (
            <Section title="Settle up">
              {transfers.map((t) => {
                const other = member(t.group, t.owedToMe ? t.from : t.to);
                return (
                  <View key={`${t.group.id}-${t.from}-${t.to}`} style={styles.transfer}>
                    <MemberAvatar member={other} size={40} />
                    <View style={styles.flex}>
                      <ThemedText type="smallBold" numberOfLines={1}>
                        {t.owedToMe ? `${other.name} owes you` : `You owe ${other.name}`}
                      </ThemedText>
                      <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                        {groupKinds[t.group.kind].emoji} {t.group.name}
                      </ThemedText>
                    </View>
                    <View style={styles.transferEnd}>
                      <ThemedText
                        type="smallBold"
                        style={[
                          styles.tabular,
                          { color: t.owedToMe ? Brand.positive : Brand.negative },
                        ]}>
                        {money.format(t.amount)}
                      </ThemedText>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          t.owedToMe
                            ? `Request ${money.format(t.amount)} from ${other.name}`
                            : `Pay ${other.name} ${money.format(t.amount)}`
                        }
                        onPress={() =>
                          setPaying({
                            group: t.group,
                            from: member(t.group, t.from),
                            to: member(t.group, t.to),
                            amount: t.amount,
                          })
                        }
                        style={({ pressed }) => [
                          styles.action,
                          {
                            backgroundColor: t.owedToMe ? theme.backgroundSelected : theme.text,
                          },
                          pressed && styles.pressed,
                        ]}>
                        <ThemedText
                          type="smallBold"
                          style={{ color: t.owedToMe ? theme.text : theme.background }}>
                          {t.owedToMe ? 'Request' : 'Pay'}
                        </ThemedText>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </Section>
          ) : null}

          <View style={styles.listHeader}>
            <ThemedText type="headline" accessibilityRole="header">
              Your bills
            </ThemedText>
            <Pressable accessibilityRole="button" onPress={newBill} hitSlop={12}>
              <ThemedText type="smallBold" style={{ color: theme.tint }}>
                New bill
              </ThemedText>
            </Pressable>
          </View>
          {[...active, ...settled].map((group) => (
            <BillCard key={group.id} group={group} format={money.format} />
          ))}

          {activity.length ? (
            <>
              <View style={styles.listHeader}>
                <ThemedText type="headline" accessibilityRole="header">
                  Recent activity
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Show all activity"
                  onPress={() => router.push('/split/activity')}
                  hitSlop={12}>
                  <ThemedText type="smallBold" style={{ color: theme.tint }}>
                    Show all
                  </ThemedText>
                </Pressable>
              </View>
              {activity.map(({ group, expense }) => (
                <ActivityCard
                  key={expense.id}
                  group={group}
                  expense={expense}
                  format={money.format}
                  showGroup
                  onPress={() => openGroup(group.id)}
                />
              ))}
            </>
          ) : null}
        </>
      )}
      <PaySheet request={paying} onClose={() => setPaying(null)} />
    </Screen>
  );
}

function BalanceCard({
  net,
  owed,
  owe,
  format,
}: {
  net: number;
  owed: number;
  owe: number;
  format: (amount: number) => string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.balanceCard, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="caption" themeColor="textSecondary">
        {net > 0 ? 'Overall, you get back' : net < 0 ? 'Overall, you owe' : 'Overall'}
      </ThemedText>
      <ThemedText
        style={[styles.net, { color: net > 0 ? Brand.positive : net < 0 ? '#FF6B6F' : theme.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit>
        {net === 0 ? 'All settled' : format(Math.abs(net))}
      </ThemedText>
      <View style={styles.split}>
        <View style={[styles.splitItem, { backgroundColor: theme.backgroundSelected }]}>
          <Icon
            name={{ ios: 'arrow.down.left', android: 'south_west' }}
            size={14}
            color={Brand.positive}
          />
          <View style={styles.flex}>
            <ThemedText type="caption" themeColor="textSecondary">
              You’re owed
            </ThemedText>
            <ThemedText type="smallBold" style={styles.tabular} numberOfLines={1}>
              {format(owed)}
            </ThemedText>
          </View>
        </View>
        <View style={[styles.splitItem, { backgroundColor: theme.backgroundSelected }]}>
          <Icon name={{ ios: 'arrow.up.right', android: 'north_east' }} size={14} color="#FF6B6F" />
          <View style={styles.flex}>
            <ThemedText type="caption" themeColor="textSecondary">
              You owe
            </ThemedText>
            <ThemedText type="smallBold" style={styles.tabular} numberOfLines={1}>
              {format(owe)}
            </ThemedText>
          </View>
        </View>
      </View>
    </View>
  );
}

function BillCard({ group, format }: { group: SplitGroup; format: (n: number) => string }) {
  const theme = useTheme();
  const me = meIn(group);
  const mine = me ? (balances(group).get(me.id) ?? 0) : 0;
  const total = groupTotal(group);
  const done = group.expenses.length > 0 && isSettled(group);
  const status = !group.expenses.length
    ? 'No expenses yet'
    : mine > 0
      ? `You get back ${format(mine)}`
      : mine < 0
        ? `You owe ${format(-mine)}`
        : 'Settled up';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${group.name}, ${format(total)} spent. ${status}`}
      onPress={() => openGroup(group.id)}
      style={({ pressed }) => [
        styles.bill,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.billBadge, { backgroundColor: groupColor(group) }]}>
        <ThemedText style={styles.billEmoji}>{groupKinds[group.kind].emoji}</ThemedText>
      </View>
      <View style={[styles.flex, styles.billText]}>
        <ThemedText type="headline" numberOfLines={1}>
          {group.name}
        </ThemedText>
        <ThemedText
          type="caption"
          numberOfLines={1}
          style={{
            color: done
              ? theme.textSecondary
              : mine > 0
                ? Brand.positive
                : mine < 0
                  ? Brand.negative
                  : theme.textSecondary,
          }}>
          {done ? '✓ ' : ''}
          {status}
        </ThemedText>
        <AvatarStack members={group.members} size={22} max={4} />
      </View>
      <View style={styles.billEnd}>
        <ThemedText type="smallBold" style={styles.tabular} numberOfLines={1}>
          {format(total)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {group.members.length} people
        </ThemedText>
      </View>
    </Pressable>
  );
}

function EmptyState() {
  const theme = useTheme();
  const steps: [string, string][] = [
    ['👥', 'Add friends from your contacts, or invite them on WhatsApp or SMS'],
    ['🧾', 'Log who paid for what. Finlio works out who owes whom'],
    ['⚡', 'Pay back with Google Pay, then mark it paid'],
  ];
  return (
    <Section>
      <View style={styles.empty}>
        <ThemedText style={styles.emptyEmoji}>🧾</ThemedText>
        <ThemedText type="headline" style={styles.center}>
          Split bills with friends
        </ThemedText>
        <View style={styles.steps}>
          {steps.map(([emoji, text]) => (
            <View key={emoji} style={styles.step}>
              <View style={[styles.stepIcon, { backgroundColor: theme.backgroundSelected }]}>
                <ThemedText>{emoji}</ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
                {text}
              </ThemedText>
            </View>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={newBill}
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
  flex: { flex: 1, minWidth: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
  balanceCard: {
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  net: { fontSize: 40, lineHeight: 48, fontWeight: 700, letterSpacing: -0.8 },
  split: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  splitItem: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.section,
    borderCurve: 'continuous',
  },
  transfer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  transferEnd: { alignItems: 'flex-end', gap: Spacing.one },
  action: {
    minHeight: MinTouch - Spacing.two,
    minWidth: 84,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.two,
  },
  bill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.section,
    borderCurve: 'continuous',
  },
  billBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  billEmoji: { fontSize: 24, lineHeight: 30, color: INK },
  billText: { gap: Spacing.one },
  billEnd: { alignItems: 'flex-end', gap: Spacing.half, maxWidth: '35%' },
  empty: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.three },
  emptyEmoji: { fontSize: 48, lineHeight: 58 },
  steps: { alignSelf: 'stretch', gap: Spacing.three },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch + Spacing.one,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
  },
});
