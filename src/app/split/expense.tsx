import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { MemberAvatar } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, SheetMaxWidth, Spacing } from '@/constants/theme';
import { addSplitExpense, useSplitGroup } from '@/data/split-store';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { parseAmount } from '@/lib/format';
import {
  expenseKinds,
  splitEqually,
  unassigned,
  type ExpenseKind,
  type Share,
  type SplitGroup,
} from '@/lib/split';

const close = () => (router.canGoBack() ? router.back() : router.replace('/split'));

/** `/split/expense?group=…`: who paid what, split equally or by amounts. */
export default function SplitExpenseScreen() {
  const { group: groupId } = useLocalSearchParams<{ group: string }>();
  const { ready, group } = useSplitGroup(groupId);
  if (!ready || !group) return null;
  return <SplitExpenseForm group={group} />;
}

function SplitExpenseForm({ group }: { group: SplitGroup }) {
  const theme = useTheme();
  const money = useMoney();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { width: windowWidth } = useWindowDimensions();
  const me = group.members.find((m) => m.me) ?? group.members[0];

  const [amountText, setAmountText] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ExpenseKind>('food');
  const [paidBy, setPaidBy] = useState(me.id);
  const [mode, setMode] = useState<'equal' | 'custom'>('equal');
  const [included, setIncluded] = useState<string[]>(group.members.map((m) => m.id));
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const amount = parseAmount(amountText) ?? 0;
  const equalShares = splitEqually(amount, included);
  const customShares: Share[] = group.members
    .map((m) => ({ memberId: m.id, amount: parseAmount(custom[m.id] ?? '') ?? 0 }))
    .filter((s) => s.amount > 0);
  const shares = mode === 'equal' ? equalShares : customShares;
  const left = mode === 'custom' ? unassigned(amount, customShares) : 0;
  const valid = amount > 0 && shares.length > 0 && left === 0;
  const column = Math.max(0, Math.min(windowWidth - insets.left - insets.right, SheetMaxWidth) - Spacing.three * 2);
  const chars = Math.max(4, amountText.length + 1);
  const amountSize = Math.max(28, Math.min(48, (column - 48) / (chars * 0.6)));

  const toggle = (id: string) =>
    setIncluded(included.includes(id) ? included.filter((m) => m !== id) : [...included, id]);

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await addSplitExpense(group.id, {
        title: title.trim() || expenseKinds[kind].label,
        kind,
        amount,
        paidBy,
        shares,
      });
      close();
    } finally {
      setSaving(false);
    }
  };

  const name = (id: string) => {
    const m = group.members.find((x) => x.id === id);
    return m?.me ? 'You' : (m?.name ?? '');
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <Pressable accessibilityRole="button" onPress={close} style={styles.toolbarButton}>
          <ThemedText type="headline" style={{ color: theme.tint }}>
            Cancel
          </ThemedText>
        </Pressable>
        <ThemedText
          type="headline"
          accessibilityRole="header"
          numberOfLines={1}
          style={styles.toolbarTitle}>
          {group.name}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          disabled={!valid || saving}
          onPress={save}
          style={[styles.toolbarButton, styles.alignEnd]}>
          <ThemedText type="headline" style={{ color: theme.tint, opacity: valid ? 1 : 0.35 }}>
            Save
          </ThemedText>
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          sides,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}>
        <View style={styles.amountRow}>
          <ThemedText style={[styles.symbol, { color: theme.textSecondary, fontSize: amountSize * 0.75 }]}>
            {money.symbol}
          </ThemedText>
          <TextInput
            value={amountText}
            onChangeText={(t) => setAmountText(t.replace(/[^0-9.,]/g, ''))}
            placeholder="0.00"
            placeholderTextColor={theme.textSecondary}
            keyboardType="decimal-pad"
            autoFocus
            accessibilityLabel="Total amount"
            // Cap the field at the available column and shrink text as it grows.
            style={[
              styles.amount,
              { color: theme.text, fontSize: amountSize, width: Math.min(column - 48, chars * amountSize * 0.6) },
            ]}
          />
        </View>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={`What was it for? (${expenseKinds[kind].label})`}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel="Description"
          returnKeyType="done"
          style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
        />

        <ThemedText type="headline">Categories</ThemedText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}>
          {(Object.keys(expenseKinds) as ExpenseKind[]).map((k) => {
            const selected = k === kind;
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setKind(k)}
                style={[
                  styles.chip,
                  { backgroundColor: selected ? theme.text : theme.backgroundElement },
                ]}>
                <ThemedText style={styles.emoji}>{expenseKinds[k].emoji}</ThemedText>
                <ThemedText
                  type="smallBold"
                  style={{ color: selected ? theme.background : theme.text }}>
                  {expenseKinds[k].label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        <ThemedText type="headline">Paid by</ThemedText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}>
          {group.members.map((m) => {
            const selected = m.id === paidBy;
            return (
              <Pressable
                key={m.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setPaidBy(m.id)}
                style={[
                  styles.chip,
                  styles.payer,
                  { backgroundColor: selected ? theme.text : theme.backgroundElement },
                ]}>
                <MemberAvatar member={m} size={28} />
                <ThemedText
                  type="smallBold"
                  style={{ color: selected ? theme.background : theme.text }}>
                  {name(m.id)}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        <ThemedText type="headline">Split</ThemedText>
        <View style={[styles.segment, { backgroundColor: theme.backgroundElement }]}>
          {(['equal', 'custom'] as const).map((value) => {
            const selected = value === mode;
            return (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setMode(value)}
                style={[styles.segmentItem, selected && { backgroundColor: theme.background }]}>
                <ThemedText
                  type="smallBold"
                  style={{ color: selected ? theme.text : theme.textSecondary }}>
                  {value === 'equal' ? 'Equally' : 'Custom'}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        <Section>
          {group.members.map((m) => {
            if (mode === 'equal') {
              const on = included.includes(m.id);
              const share = equalShares.find((s) => s.memberId === m.id)?.amount ?? 0;
              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => toggle(m.id)}
                  style={styles.member}>
                  <MemberAvatar member={m} size={36} />
                  <ThemedText style={styles.flex}>{name(m.id)}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.tabular}>
                    {on ? money.format(share) : '—'}
                  </ThemedText>
                  <Icon
                    name={
                      on
                        ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                        : { ios: 'circle', android: 'radio_button_unchecked' }
                    }
                    size={22}
                    color={on ? theme.tint : theme.textSecondary}
                  />
                </Pressable>
              );
            }
            return (
              <View key={m.id} style={styles.member}>
                <MemberAvatar member={m} size={36} />
                <ThemedText style={styles.flex}>{name(m.id)}</ThemedText>
                <TextInput
                  value={custom[m.id] ?? ''}
                  onChangeText={(t) => setCustom({ ...custom, [m.id]: t.replace(/[^0-9.,]/g, '') })}
                  placeholder="0"
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="decimal-pad"
                  accessibilityLabel={m.me ? 'Your share' : `${name(m.id)}’s share`}
                  style={[
                    styles.shareInput,
                    { color: theme.text, backgroundColor: theme.backgroundSelected },
                  ]}
                />
              </View>
            );
          })}
          {mode === 'custom' && amount > 0 ? (
            <ThemedText
              type="smallBold"
              style={[styles.center, { color: left === 0 ? Brand.positive : Brand.negative }]}
              accessibilityLiveRegion="polite">
              {left === 0
                ? 'Adds up to the total'
                : left > 0
                  ? `${money.format(left)} left to assign`
                  : `${money.format(-left)} over the total`}
            </ThemedText>
          ) : null}
          {mode === 'equal' && !included.length ? (
            <ThemedText type="small" style={[styles.center, { color: Brand.negative }]}>
              Pick at least one person.
            </ThemedText>
          ) : null}
        </Section>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: { flexDirection: 'row', alignItems: 'center', ...sheetColumn },
  toolbarButton: { minWidth: 64, minHeight: MinTouch, justifyContent: 'center' },
  toolbarTitle: { flex: 1, textAlign: 'center' },
  alignEnd: { alignItems: 'flex-end' },
  content: { ...sheetColumn, gap: Spacing.three, paddingTop: Spacing.three },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  symbol: { fontSize: 32, lineHeight: 40, fontWeight: 600 },
  amount: {
    fontSize: 48,
    fontWeight: 700,
    textAlign: 'center',
    paddingVertical: Spacing.two,
    minWidth: 0,
  },
  input: {
    minHeight: MinTouch + Spacing.one,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    fontSize: 16,
  },
  row: { gap: Spacing.two },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  payer: { paddingLeft: Spacing.one },
  emoji: { fontSize: 18, lineHeight: 24 },
  segment: { flexDirection: 'row', padding: Spacing.one, borderRadius: Radius.pill },
  segmentItem: {
    flex: 1,
    minHeight: MinTouch - Spacing.one,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  member: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: MinTouch },
  shareInput: {
    width: 110,
    minHeight: MinTouch - Spacing.one,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    textAlign: 'right',
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  tabular: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
});
