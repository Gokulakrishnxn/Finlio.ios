// Building blocks for Split: pastel member avatars, avatar stacks, the bill
// bubbles and activity cards from the design.
import { Pressable, StyleSheet, View } from 'react-native';

import { initials } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDay, formatTime } from '@/lib/format';
import {
  expenseKinds,
  groupKinds,
  memberColors,
  type Member,
  type SplitExpense,
  type SplitGroup,
} from '@/lib/split';

const INK = '#0B0B0F';

/** A friend's initials on their pastel colour. */
export function MemberAvatar({ member, size = 36 }: { member: Member; size?: number }) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: member.color },
      ]}
      accessible={false}>
      <ThemedText
        style={{ color: INK, fontSize: size * 0.38, lineHeight: size * 0.46, fontWeight: 700 }}>
        {initials(member.name)}
      </ThemedText>
    </View>
  );
}

/** Overlapping avatars, with "+n" when there are more than `max`. */
export function AvatarStack({
  members,
  size = 24,
  max = 5,
}: {
  members: Member[];
  size?: number;
  max?: number;
}) {
  const theme = useTheme();
  const shown = members.slice(0, max);
  const more = members.length - shown.length;
  return (
    <View style={styles.stack} accessible={false}>
      {shown.map((m, i) => (
        <View
          key={m.id}
          style={[
            styles.stackItem,
            {
              marginLeft: i ? -size * 0.3 : 0,
              borderColor: theme.backgroundElement,
              borderRadius: size,
            },
          ]}>
          <MemberAvatar member={m} size={size} />
        </View>
      ))}
      {more > 0 ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.more}>
          +{more}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** Emoji and label pill for an expense or group kind. */
export function KindChip({ emoji, label }: { emoji: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.kind, { backgroundColor: theme.backgroundSelected }]}>
      <ThemedText style={styles.kindEmoji}>{emoji}</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

/** A stable pastel per group, so a bill keeps its colour as others are added. */
export function groupColor(group: SplitGroup): string {
  let hash = 0;
  for (const ch of group.id) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return memberColors[hash % memberColors.length];
}

const BUBBLE_MIN = 84;
const BUBBLE_MAX = 156;

/**
 * Active bills as floating bubbles sized by how much was spent; the biggest
 * sits in the middle.
 */
export function BillBubbles({
  groups,
  totals,
  format,
  onPress,
}: {
  groups: SplitGroup[];
  totals: number[];
  format: (amount: number) => string;
  onPress: (group: SplitGroup) => void;
}) {
  const max = Math.max(...totals, 1);
  const order = groups
    .map((group, i) => ({ group, total: totals[i], color: groupColor(group) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
  // Largest in the centre, the rest alternating to either side.
  const arranged: typeof order = [];
  order.forEach((item, i) => (i % 2 ? arranged.unshift(item) : arranged.push(item)));

  return (
    <View style={styles.bubbles}>
      {arranged.map(({ group, total, color }, i) => {
        const size = BUBBLE_MIN + (BUBBLE_MAX - BUBBLE_MIN) * Math.sqrt(total / max);
        return (
          <Pressable
            key={group.id}
            accessibilityRole="button"
            accessibilityLabel={`${group.name}, ${format(total)}`}
            onPress={() => onPress(group)}
            style={({ pressed }) => [
              styles.bubble,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: color,
                marginTop: i % 2 ? Spacing.five : 0,
              },
              pressed && styles.pressed,
            ]}>
            <ThemedText style={{ fontSize: size * 0.24, lineHeight: size * 0.3 }}>
              {groupKinds[group.kind].emoji}
            </ThemedText>
            <ThemedText type="smallBold" style={{ color: INK }} numberOfLines={1}>
              {format(total)}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One shared expense: kind, amount, who paid and who it was split with. */
export function ActivityCard({
  group,
  expense,
  format,
  onPress,
  onLongPress,
  showGroup = false,
}: {
  group: SplitGroup;
  expense: SplitExpense;
  format: (amount: number) => string;
  onPress?: () => void;
  onLongPress?: () => void;
  showGroup?: boolean;
}) {
  const theme = useTheme();
  const payer = group.members.find((m) => m.id === expense.paidBy);
  const shared = group.members.filter((m) => expense.shares.some((s) => s.memberId === m.id));
  const kind = expenseKinds[expense.kind];
  const payerName = payer?.me ? 'You' : (payer?.name ?? 'Someone');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${expense.title}, ${format(expense.amount)}. ${payerName} paid, split ${shared.length} ways.`}
      accessibilityHint={onLongPress ? 'Long press to delete' : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, borderColor: theme.separator },
        pressed && styles.pressed,
      ]}>
      <View style={styles.cardTop}>
        <View style={styles.cardKind}>
          {payer ? <MemberAvatar member={payer} size={26} /> : null}
          <KindChip emoji={kind.emoji} label={showGroup ? group.name : kind.label} />
        </View>
        <ThemedText style={styles.cardAmount}>{format(expense.amount)}</ThemedText>
      </View>
      <View style={styles.cardBottom}>
        <View style={styles.flex}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {payerName} paid for {expense.title}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {formatDay(expense.date)} · {formatTime(expense.date)}
          </ThemedText>
        </View>
        <AvatarStack members={shared} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  stack: { flexDirection: 'row', alignItems: 'center' },
  stackItem: { borderWidth: 2 },
  more: { marginLeft: Spacing.one },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  kindEmoji: { fontSize: 13, lineHeight: 18 },
  bubbles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
  bubble: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
    padding: Spacing.two,
  },
  card: {
    borderRadius: Radius.section,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardKind: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexShrink: 1 },
  cardAmount: { fontSize: 22, lineHeight: 28, fontWeight: 600, fontVariant: ['tabular-nums'] },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.three },
});
