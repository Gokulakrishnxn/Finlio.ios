import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddFromContacts, ContactPicker } from '@/components/contact-picker';
import { GPayLogo } from '@/components/gpay-logo';
import { Icon, type IconName } from '@/components/icon';
import { InviteSheet } from '@/components/invite-sheet';
import { PaySheet, type PayRequest } from '@/components/pay-sheet';
import { ActivityCard, MemberAvatar, groupColor } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useAccount } from '@/data/account-store';
import { useAuth } from '@/data/auth-store';
import { useJoinLink } from '@/data/bill-invites';
import {
  addMembers,
  deleteGroup,
  deleteSplitExpense,
  markInvited,
  useSplitGroup,
} from '@/data/split-store';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { ForcedColorScheme, useTheme } from '@/hooks/use-theme';
import { confirm } from '@/lib/confirm';
import { formatDay } from '@/lib/format';
import { draftInvite } from '@/lib/invite';
import {
  balances,
  cleanName,
  groupKinds,
  groupTotal,
  meIn,
  settleUp,
  type Member,
  type PaymentMethod,
} from '@/lib/split';

const close = () => (router.canGoBack() ? router.back() : router.replace('/split'));
const nameOf = (m: Member | undefined) => (m ? (m.me ? 'You' : m.name) : 'Someone');
const INK = '#0B0B0F';
const methodLabel = (method?: PaymentMethod) =>
  method === 'gpay' ? 'Google Pay' : method === 'cash' ? 'Cash / other' : 'Paid';

/** One split bill: where everyone stands, how to settle, people and expenses. */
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
  const [paying, setPaying] = useState<PayRequest | null>(null);
  const { userId } = useAuth();
  // Fetched when an invite is opened, so the note can carry the join link.
  const joinLink = useJoinLink(inviteIds ? group : undefined);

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
  const others = group.members.filter((m) => !m.me);
  const kind = groupKinds[group.kind];
  // Bills only on this phone belong to the user; shared bills to whoever made them.
  const isOwner = !group.ownerId || group.ownerId === userId;
  const ownsBill = (m: Member) => (group.ownerId ? m.userId === group.ownerId : Boolean(m.me));
  const role = (m: Member) =>
    ownsBill(m)
      ? 'Bill owner'
      : m.me
        ? 'You'
        : m.userId
          ? 'Joined'
          : m.invitedAt
            ? 'Invited'
            : 'Not invited yet';
  // Members can remove what they added; the owner can remove anything.
  const canRemove = (createdBy?: string) => isOwner || !createdBy || createdBy === userId;

  const addExpense = () => router.push({ pathname: '/split/expense', params: { group: group.id } });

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

  const inviteTargets = inviteIds
    ? group.members.filter((m) => inviteIds.includes(m.id) && !m.me && !m.userId)
    : [];
  const inviteDraft = inviteTargets.length
    ? draftInvite({
        fromName: profile.name,
        billName: group.name,
        friendCount: others.length,
        recipients: inviteTargets.map((m) => ({ name: m.name, phone: m.phone })),
        joinUrl: joinLink,
      })
    : null;

  const status = !group.expenses.length
    ? 'Add the first expense'
    : mine > 0
      ? `You get back ${money.format(mine)}`
      : mine < 0
        ? `You owe ${money.format(-mine)}`
        : 'You’re all settled up';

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
        <View style={styles.flex} />
        {isOwner ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete bill"
            onPress={removeGroup}
            style={[styles.toolbarButton, styles.alignEnd]}>
            <Icon
              name={{ ios: 'trash', android: 'delete' }}
              size={18}
              color={theme.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          sides,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}>
        <ForcedColorScheme value="dark">
          <Hero
            emoji={kind.emoji}
            color={groupColor(group)}
            name={group.name}
            detail={`${group.purpose ?? kind.label} · ${group.members.length} people`}
            total={money.format(total)}
            status={status}
            statusColor={mine > 0 ? Brand.positive : mine < 0 ? '#FF6B6F' : undefined}
            members={group.members}
          />
        </ForcedColorScheme>

        <View style={styles.actions}>
          <QuickAction
            label="Add expense"
            icon={{ ios: 'plus', android: 'add' }}
            primary
            onPress={addExpense}
          />
          <QuickAction
            label="Invite"
            icon={{ ios: 'paperplane', android: 'send' }}
            disabled={!others.length}
            onPress={() => setInviteIds(others.map((m) => m.id))}
          />
          <QuickAction
            label="Settle up"
            icon={{ ios: 'indianrupeesign.circle', android: 'currency_rupee' }}
            disabled={!transfers.length}
            onPress={() => {
              const first =
                transfers.find((t) => t.from === me?.id) ??
                transfers.find((t) => t.to === me?.id) ??
                transfers[0];
              if (first)
                setPaying({
                  group,
                  from: member(first.from)!,
                  to: member(first.to)!,
                  amount: first.amount,
                });
            }}
          />
        </View>

        {transfers.length ? (
          <Section title="Settle up">
            {transfers.map((t) => {
              const from = member(t.from)!;
              const to = member(t.to)!;
              const iPay = from.me;
              const iCollect = to.me;
              return (
                <View key={`${t.from}-${t.to}`} style={styles.transfer}>
                  <View style={styles.pair}>
                    <MemberAvatar member={from} size={32} />
                    <View style={[styles.pairArrow, { backgroundColor: theme.backgroundElement }]}>
                      <Icon
                        name={{ ios: 'arrow.right', android: 'arrow_forward' }}
                        size={10}
                        color={theme.textSecondary}
                      />
                    </View>
                    <MemberAvatar member={to} size={32} />
                  </View>
                  <View style={styles.flex}>
                    <ThemedText type="smallBold" numberOfLines={1}>
                      {iPay ? `You pay ${to.name}` : `${from.name} pays ${nameOf(to)}`}
                    </ThemedText>
                    <ThemedText
                      type="caption"
                      numberOfLines={1}
                      style={[
                        styles.tabular,
                        {
                          color: iPay
                            ? Brand.negative
                            : iCollect
                              ? Brand.positive
                              : theme.textSecondary,
                        },
                      ]}>
                      {money.format(t.amount)}
                    </ThemedText>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      iPay
                        ? `Pay ${to.name} ${money.format(t.amount)}`
                        : iCollect
                          ? `Request ${money.format(t.amount)} from ${from.name}`
                          : `Mark that ${from.name} paid ${to.name}`
                    }
                    onPress={() => setPaying({ group, from, to, amount: t.amount })}
                    style={({ pressed }) => [
                      styles.settle,
                      { backgroundColor: iPay ? theme.text : theme.backgroundSelected },
                      pressed && styles.pressed,
                    ]}>
                    <ThemedText
                      type="smallBold"
                      style={{ color: iPay ? theme.background : theme.text }}>
                      {iPay ? 'Pay' : iCollect ? 'Request' : 'Mark paid'}
                    </ThemedText>
                  </Pressable>
                </View>
              );
            })}
          </Section>
        ) : null}

        <Section title="People">
          {group.members.map((m) => {
            const value = net.get(m.id) ?? 0;
            return (
              <View key={m.id} style={styles.person}>
                <MemberAvatar member={m} size={40} />
                <View style={styles.flex}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {nameOf(m)}
                  </ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                    {[role(m), m.me ? undefined : m.phone].filter(Boolean).join(' · ')}
                  </ThemedText>
                </View>
                <ThemedText
                  type="caption"
                  numberOfLines={1}
                  style={[
                    styles.tabular,
                    styles.personBalance,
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
                    ? `gets ${money.format(value)}`
                    : value < 0
                      ? `owes ${money.format(-value)}`
                      : 'settled'}
                </ThemedText>
                {!m.me && !m.userId ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={m.invitedAt ? `Invite ${m.name} again` : `Invite ${m.name}`}
                    onPress={() => setInviteIds([m.id])}
                    style={({ pressed }) => [
                      styles.inviteButton,
                      { backgroundColor: theme.backgroundSelected },
                      pressed && styles.pressed,
                    ]}>
                    <Icon
                      name={{ ios: 'paperplane', android: 'send' }}
                      size={14}
                      color={m.invitedAt ? theme.textSecondary : theme.tint}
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
              placeholder="Add someone by name"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Add someone by name"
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
              onLongPress={
                canRemove(expense.createdBy)
                  ? () => removeExpense(expense.id, expense.title)
                  : undefined
              }
            />
          ))
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={addExpense}
            style={({ pressed }) => [
              styles.emptyExpenses,
              { borderColor: theme.separator },
              pressed && styles.pressed,
            ]}>
            <ThemedText style={styles.emptyEmoji}>🧾</ThemedText>
            <ThemedText type="smallBold">Add the first expense</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
              Who paid, how much, and who it was for.
            </ThemedText>
          </Pressable>
        )}

        {group.settlements.length ? (
          <Section title="Payments">
            {group.settlements.map((s) => (
              <View key={s.id} style={styles.person}>
                {s.method === 'gpay' ? (
                  <View style={styles.paidLogo}>
                    <GPayLogo height={12} />
                  </View>
                ) : (
                  <View style={[styles.paidIcon, { backgroundColor: `${Brand.positive}26` }]}>
                    <Icon
                      name={{ ios: 'banknote', android: 'payments' }}
                      size={14}
                      color={Brand.positive}
                    />
                  </View>
                )}
                <View style={styles.flex}>
                  <ThemedText type="small" numberOfLines={1}>
                    {nameOf(member(s.from))} paid {member(s.to)?.me ? 'you' : nameOf(member(s.to))}
                  </ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                    {methodLabel(s.method)} · {formatDay(s.date)}
                  </ThemedText>
                </View>
                <ThemedText type="smallBold" style={styles.tabular}>
                  {money.format(s.amount)}
                </ThemedText>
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
      <PaySheet request={paying} onClose={() => setPaying(null)} />
    </View>
  );
}

function Hero({
  emoji,
  color,
  name,
  detail,
  total,
  status,
  statusColor,
  members,
}: {
  emoji: string;
  color: string;
  name: string;
  detail: string;
  total: string;
  status: string;
  statusColor?: string;
  members: Member[];
}) {
  const theme = useTheme();
  return (
    <View style={[styles.hero, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.heroTop}>
        <View style={[styles.heroBadge, { backgroundColor: color }]}>
          <ThemedText style={styles.heroEmoji}>{emoji}</ThemedText>
        </View>
        <View style={styles.flex}>
          <ThemedText type="section" numberOfLines={2} accessibilityRole="header">
            {name}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {detail}
          </ThemedText>
        </View>
      </View>
      <View>
        <ThemedText type="caption" themeColor="textSecondary">
          Total spent
        </ThemedText>
        <ThemedText style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
          {total}
        </ThemedText>
        <ThemedText type="smallBold" style={{ color: statusColor ?? theme.textSecondary }}>
          {status}
        </ThemedText>
      </View>
      <View style={styles.heroPeople}>
        {members.slice(0, 7).map((m, i) => (
          <View
            key={m.id}
            style={[
              styles.heroAvatar,
              { marginLeft: i ? -10 : 0, borderColor: theme.backgroundElement },
            ]}>
            <MemberAvatar member={m} size={34} />
          </View>
        ))}
        {members.length > 7 ? (
          <ThemedText type="caption" themeColor="textSecondary" style={styles.more}>
            +{members.length - 7}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

function QuickAction({
  label,
  icon,
  primary,
  disabled,
  onPress,
}: {
  label: string;
  icon: IconName;
  primary?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const fg = primary ? theme.background : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quick,
        { backgroundColor: primary ? theme.text : theme.backgroundElement },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={18} color={fg} />
      <ThemedText type="caption" style={[styles.quickLabel, { color: fg }]} numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  missing: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  toolbar: { flexDirection: 'row', alignItems: 'center', ...sheetColumn },
  toolbarButton: { minWidth: MinTouch, minHeight: MinTouch, justifyContent: 'center' },
  alignEnd: { alignItems: 'flex-end' },
  content: { ...sheetColumn, gap: Spacing.three, paddingTop: Spacing.one },
  hero: {
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  heroBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEmoji: { fontSize: 28, lineHeight: 34, color: INK },
  total: { fontSize: 38, lineHeight: 46, fontWeight: 700, fontVariant: ['tabular-nums'] },
  heroPeople: { flexDirection: 'row', alignItems: 'center' },
  heroAvatar: { borderWidth: 2, borderRadius: 999 },
  more: { marginLeft: Spacing.two },
  actions: { flexDirection: 'row', gap: Spacing.two },
  quick: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 64,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.section,
    borderCurve: 'continuous',
  },
  quickLabel: { fontWeight: 600 },
  transfer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  pair: { flexDirection: 'row', alignItems: 'center' },
  pairArrow: {
    width: 18,
    height: 18,
    borderRadius: 9,
    marginHorizontal: -4,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settle: {
    minHeight: MinTouch - Spacing.two,
    minWidth: 84,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouch,
  },
  personBalance: { maxWidth: '35%' },
  inviteButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPerson: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: {
    flex: 1,
    minHeight: MinTouch,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
    outlineWidth: 0,
  },
  addButton: {
    width: MinTouch,
    height: MinTouch,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  emptyExpenses: {
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.four,
    borderRadius: Radius.section,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  emptyEmoji: { fontSize: 32, lineHeight: 40 },
  paidLogo: {
    width: 56,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paidIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabular: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
});
