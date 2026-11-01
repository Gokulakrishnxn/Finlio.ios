import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddFromContacts, ContactPicker } from '@/components/contact-picker';
import { Icon } from '@/components/icon';
import { InviteSheet } from '@/components/invite-sheet';
import { ActivityCard, MemberAvatar } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useAccount } from '@/data/account-store';
import {
  addMembers,
  deleteGroup,
  deleteSplitExpense,
  markInvited,
  recordSettlement,
  useSplitGroup,
} from '@/data/split-store';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { confirm } from '@/lib/confirm';
import { formatDay } from '@/lib/format';
import { draftInvite } from '@/lib/invite';
import { balances, cleanName, groupKinds, groupTotal, meIn, settleUp, type Member } from '@/lib/split';

const close = () => (router.canGoBack() ? router.back() : router.replace('/split'));
const nameOf = (m: Member | undefined) => (m ? (m.me ? 'You' : m.name) : 'Someone');

/** One split bill: people, who owes whom, and the expenses behind it. */
export default function SplitGroupScreen() {
  const theme = useTheme();
  const money = useMoney();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { profile } = useAccount();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, group } = useSplitGroup(id);
  const [newPerson, setNewPerson] = useState('');
  const [picking, setPicking] = useState(false);
  const [inviteIds, setInviteIds] = useState<string[] | null>(null);

  if (!ready) return <View style={[styles.flex, { backgroundColor: theme.background }]} />;
  if (!group) {
    return (
      <View style={[styles.flex, styles.missing, { backgroundColor: theme.background }]}>
        <ThemedText themeColor="textSecondary">This bill was deleted.</ThemedText>
        <Pressable accessibilityRole="button" onPress={close} style={styles.toolbarButton}>
          <ThemedText type="headline" style={{ color: theme.tint }}>
            Go back
          </ThemedText>
        </Pressable>
      </View>
    );
  }

  const member = (memberId: string) => group.members.find((m) => m.id === memberId);
  const net = balances(group);
  const transfers = settleUp(net);
  const me = meIn(group);
  const mine = me ? (net.get(me.id) ?? 0) : 0;
  const total = groupTotal(group);

  const addExpense = () => router.push({ pathname: '/split/expense', params: { group: group.id } });

  const settle = async (from: string, to: string, amount: number) => {
    const ok = await confirm(
      'Record payment?',
      `${nameOf(member(from))} paid ${nameOf(member(to))} ${money.format(amount)} outside Finlio.`,
      'Record',
    );
    if (ok) await recordSettlement(group.id, { from, to, amount });
  };

  const removeExpense = async (expenseId: string, title: string) => {
    if (
      await confirm('Delete expense?', `“${title}” will be removed from ${group.name}.`, 'Delete')
    ) {
      await deleteSplitExpense(group.id, expenseId);
    }
  };

  const removeGroup = async () => {
    if (
      await confirm('Delete bill?', `${group.name} and all its expenses will be deleted.`, 'Delete')
    ) {
      close();
      await deleteGroup(group.id);
    }
  };

  const addPerson = async () => {
    const person = cleanName(newPerson);
    if (!person || group.members.some((m) => m.name.toLowerCase() === person.toLowerCase())) return;
    setNewPerson('');
    await addMembers(group.id, [{ name: person }]);
  };

  const others = group.members.filter((m) => !m.me);
  const inviteTargets = inviteIds
    ? group.members.filter((m) => inviteIds.includes(m.id) && !m.me)
    : [];
  const inviteDraft = inviteTargets.length
    ? draftInvite({
        fromName: profile.name,
        billName: group.name,
        friendCount: others.length,
        recipients: inviteTargets.map((m) => ({ name: m.name, phone: m.phone })),
      })
    : null;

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
        <ThemedText
          type="headline"
          numberOfLines={1}
          style={styles.toolbarTitle}
          accessibilityRole="header">
          {group.name}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete bill"
          onPress={removeGroup}
          style={[styles.toolbarButton, styles.alignEnd]}>
          <Icon name={{ ios: 'trash', android: 'delete' }} size={18} color={theme.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          sides,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}>
        {/* People in a dashed ring, with the add button on its edge (from the design). */}
        <View style={styles.hero}>
          <View style={[styles.namePill, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="caption">
              {groupKinds[group.kind].emoji} {groupKinds[group.kind].label}
            </ThemedText>
          </View>
          <View style={[styles.ring, { borderColor: theme.separator }]}>
            <View style={styles.cluster}>
              {group.members.slice(0, 6).map((m) => (
                <View key={m.id} style={styles.clusterItem}>
                  <MemberAvatar member={m} size={52} />
                </View>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add expense"
              onPress={addExpense}
              style={({ pressed }) => [
                styles.fab,
                { backgroundColor: theme.tint },
                pressed && styles.pressed,
              ]}>
              <Icon name={{ ios: 'plus', android: 'add' }} size={22} color="#FFFFFF" />
            </Pressable>
          </View>
          <View style={styles.summary}>
            <ThemedText type="caption" themeColor="textSecondary">
              Total spent
            </ThemedText>
            <ThemedText style={styles.total} numberOfLines={1} adjustsFontSizeToFit>{money.format(total)}</ThemedText>
            <ThemedText
              type="smallBold"
              style={{
                color: mine > 0 ? Brand.positive : mine < 0 ? Brand.negative : theme.textSecondary,
              }}>
              {mine > 0
                ? `You get back ${money.format(mine)}`
                : mine < 0
                  ? `You owe ${money.format(-mine)}`
                  : group.expenses.length
                    ? 'You’re all settled up'
                    : 'Add the first expense'}
            </ThemedText>
          </View>
        </View>

        {transfers.length ? (
          <Section title="Settle Up">
            {transfers.map((t) => (
              <View key={`${t.from}-${t.to}`} style={styles.transfer}>
                <View style={styles.pair}>
                  <MemberAvatar member={member(t.from)!} size={32} />
                  <Icon
                    name={{ ios: 'arrow.right', android: 'arrow_forward' }}
                    size={12}
                    color={theme.textSecondary}
                  />
                  <MemberAvatar member={member(t.to)!} size={32} />
                </View>
                <View style={styles.flex}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {nameOf(member(t.from))}
                  </ThemedText>
                  <ThemedText
                    type="caption"
                    themeColor="textSecondary"
                    numberOfLines={1}
                    style={styles.tabular}>
                    {member(t.from)?.me ? 'pay' : 'pays'} {nameOf(member(t.to))} ·{' '}
                    {money.format(t.amount)}
                  </ThemedText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Record that ${nameOf(member(t.from))} paid ${nameOf(member(t.to))} ${money.format(t.amount)}`}
                  onPress={() => settle(t.from, t.to, t.amount)}
                  style={({ pressed }) => [
                    styles.settle,
                    { backgroundColor: theme.text },
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText type="smallBold" style={{ color: theme.background }}>
                    Settle
                  </ThemedText>
                </Pressable>
              </View>
            ))}
          </Section>
        ) : null}

        <Section
          title="People"
          action={others.length ? 'Invite all' : undefined}
          onAction={() => setInviteIds(others.map((m) => m.id))}>
          {group.members.map((m) => {
            const value = net.get(m.id) ?? 0;
            return (
              <View key={m.id} style={styles.person}>
                <MemberAvatar member={m} size={36} />
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1}>{nameOf(m)}</ThemedText>
                  {!m.me && (m.invitedAt || m.phone) ? (
                    <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                      {[m.invitedAt ? 'Invited' : null, m.phone].filter(Boolean).join(' · ')}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText
                  type="small"
                  numberOfLines={1}
                  style={[
                    styles.tabular,
                    {
                      color:
                        value > 0
                          ? Brand.positive
                          : value < 0
                            ? Brand.negative
                            : theme.textSecondary,
                    },
                  ]}>
                  {value > 0
                    ? `gets back ${money.format(value)}`
                    : value < 0
                      ? `owes ${money.format(-value)}`
                      : 'settled'}
                </ThemedText>
                {!m.me ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      m.invitedAt ? `Invite ${nameOf(m)} again` : `Invite ${nameOf(m)}`
                    }
                    onPress={() => setInviteIds([m.id])}
                    hitSlop={8}
                    style={styles.inviteHit}>
                    <Icon
                      name={{ ios: 'square.and.arrow.up', android: 'share' }}
                      size={16}
                      color={m.invitedAt ? theme.tint : theme.text}
                    />
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          <View style={styles.addPerson}>
            <TextInput
              value={newPerson}
              onChangeText={setNewPerson}
              onSubmitEditing={addPerson}
              placeholder="Add a person"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Add a person"
              autoCapitalize="words"
              returnKeyType="done"
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.backgroundSelected },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add person"
              disabled={!newPerson.trim()}
              onPress={addPerson}
              style={[
                styles.addButton,
                { backgroundColor: theme.text },
                !newPerson.trim() && styles.disabled,
              ]}>
              <Icon name={{ ios: 'plus', android: 'add' }} size={16} color={theme.background} />
            </Pressable>
          </View>
          <AddFromContacts onPress={() => setPicking(true)} />
        </Section>

        <View style={styles.listHeader}>
          <ThemedText type="headline" accessibilityRole="header">
            Expenses
          </ThemedText>
          <Pressable accessibilityRole="button" onPress={addExpense} hitSlop={12}>
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              Add
            </ThemedText>
          </Pressable>
        </View>
        {group.expenses.length ? (
          group.expenses.map((expense) => (
            <ActivityCard
              key={expense.id}
              group={group}
              expense={expense}
              format={money.format}
              onLongPress={() => removeExpense(expense.id, expense.title)}
            />
          ))
        ) : (
          <ThemedText themeColor="textSecondary" style={styles.center}>
            No expenses yet. Tap + to add what someone paid.
          </ThemedText>
        )}

        {group.settlements.length ? (
          <Section title="Payments">
            {group.settlements.map((s) => (
              <View key={s.id} style={styles.person}>
                <Icon
                  name={{ ios: 'checkmark.circle.fill', android: 'check_circle' }}
                  size={20}
                  color={Brand.positive}
                />
                <ThemedText type="small" style={styles.flex} numberOfLines={1}>
                  {nameOf(member(s.from))} paid {nameOf(member(s.to))}
                </ThemedText>
                <View style={styles.alignEnd}>
                  <ThemedText type="smallBold" style={styles.tabular}>
                    {money.format(s.amount)}
                  </ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {formatDay(s.date)}
                  </ThemedText>
                </View>
              </View>
            ))}
          </Section>
        ) : null}
      </ScrollView>
      <ContactPicker
        visible={picking}
        takenNames={group.members.map((m) => m.name)}
        onClose={() => setPicking(false)}
        onAdd={(people) => {
          void addMembers(group.id, people);
        }}
      />
      <InviteSheet
        draft={inviteDraft}
        onClose={() => setInviteIds(null)}
        onShared={() => {
          if (inviteIds) void markInvited(group.id, inviteIds);
        }}
      />
    </View>
  );
}

const RING = 220;
const FAB = 52;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  missing: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  toolbar: { flexDirection: 'row', alignItems: 'center', ...sheetColumn },
  toolbarButton: { minWidth: MinTouch, minHeight: MinTouch, justifyContent: 'center' },
  toolbarTitle: { flex: 1, textAlign: 'center' },
  alignEnd: { alignItems: 'flex-end' },
  content: { ...sheetColumn, gap: Spacing.three, paddingTop: Spacing.two },
  hero: { alignItems: 'center', gap: Spacing.three },
  namePill: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  ring: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cluster: { width: 170, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  clusterItem: { marginHorizontal: -4, marginVertical: -6 },
  fab: {
    position: 'absolute',
    right: 0,
    bottom: Spacing.three,
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: { alignItems: 'center', gap: Spacing.half, maxWidth: '100%' },
  total: { fontSize: 34, lineHeight: 42, fontWeight: 600, fontVariant: ['tabular-nums'], maxWidth: '100%' },
  transfer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  pair: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  settle: {
    minHeight: MinTouch - Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouch - Spacing.one,
  },
  inviteHit: {
    minWidth: MinTouch,
    minHeight: MinTouch,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  addPerson: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: {
    flex: 1,
    minHeight: MinTouch,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  addButton: {
    width: MinTouch,
    height: MinTouch,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tabular: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
});
