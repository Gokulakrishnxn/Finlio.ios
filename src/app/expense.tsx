import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '@/components/date-field';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, SheetMaxWidth, Spacing } from '@/constants/theme';
import {
  addExpense,
  deleteExpense,
  updateExpense,
  useExpenses,
} from '@/data/expenses-store';
import { useCategories } from '@/data/category-store';
import type { Category, Expense } from '@/data/mock';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { parseAmount } from '@/lib/format';

// Opened via deep link there is nothing to go back to, so land on Home.
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

// Amount field sizing: digits are about 0.6em wide in the bold system font.
const MAX_AMOUNT_SIZE = 48;
const MIN_AMOUNT_SIZE = 28;
const CHAR_WIDTH = 0.6;

const amountToText = (amount: number) =>
  Number.isInteger(amount) ? String(amount) : amount.toFixed(2);

/** `/expense` adds a new expense; `/expense?id=…` edits that one. */
export default function ExpenseScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ready, items } = useExpenses();

  if (!id) return <ExpenseForm />;
  // Wait for storage so the form starts from the saved values.
  if (!ready) return null;
  const existing = items.find((item) => item.id === id);
  if (!existing) return <NotFound />;
  return <ExpenseForm key={id} existing={existing} />;
}

function ExpenseForm({ existing }: { existing?: Expense }) {
  const theme = useTheme();
  const money = useMoney();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { width: windowWidth } = useWindowDimensions();
  const editing = existing !== undefined;
  const { list: categoryList, meta: categoryMeta, lastAdded } = useCategories();

  const [amountText, setAmountText] = useState(existing ? amountToText(existing.amount) : '');
  const [category, setCategory] = useState<Category>(existing?.category ?? 'groceries');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState(() => (existing ? new Date(existing.date) : new Date()));
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);
  // A category made from this form (New) is selected once it's saved.
  const [seenAdded, setSeenAdded] = useState(lastAdded);
  if (lastAdded !== seenAdded) {
    setSeenAdded(lastAdded);
    if (lastAdded) setCategory(lastAdded);
  }

  const amount = parseAmount(amountText);
  const canSave = amount !== null && !saving;

  const save = async () => {
    if (amount === null) return;
    setSaving(true);
    try {
      const values = {
        amount,
        category,
        title: title.trim() || categoryMeta(category).label,
        date: date.toISOString(),
        note: note.trim() || undefined,
      };
      if (existing) await updateExpense(existing.id, values);
      else await addExpense(values);
      close();
    } finally {
      setSaving(false);
    }
  };

  // No confirmation dialog: the undo toast makes deletion reversible.
  const remove = async () => {
    if (!existing) return;
    await deleteExpense(existing.id);
    close();
  };

  const inputStyle = [styles.input, { color: theme.text }];

  // Shrink the amount as digits are added so it always fits beside its
  // symbol, from a 320pt iPhone SE up to the capped column on iPad.
  const column =
    Math.min(windowWidth - insets.left - insets.right, SheetMaxWidth) - Spacing.three * 2;
  const chars = Math.max(4, amountText.length + 1);
  const amountSize = Math.max(
    MIN_AMOUNT_SIZE,
    Math.min(MAX_AMOUNT_SIZE, column / ((chars + money.symbol.length) * CHAR_WIDTH)),
  );

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      {/* Sheet toolbar: Cancel on the leading side, the confirming action trailing. */}
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <Pressable accessibilityRole="button" onPress={close} style={styles.toolbarButton}>
          <ThemedText style={{ color: theme.tint }}>Cancel</ThemedText>
        </Pressable>
        <ThemedText type="headline" accessibilityRole="header">
          {editing ? 'Edit Expense' : 'New Expense'}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          disabled={!canSave}
          onPress={save}
          style={[styles.toolbarButton, styles.toolbarEnd]}>
          <ThemedText type="headline" style={{ color: canSave ? theme.tint : theme.textSecondary }}>
            {editing ? 'Save' : 'Add'}
          </ThemedText>
        </Pressable>
      </View>

      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, sides, { paddingBottom: insets.bottom + Spacing.five }]}>
        <View style={styles.amountRow}>
          <ThemedText
            type="money"
            themeColor="textSecondary"
            style={{ fontSize: amountSize * 0.75, lineHeight: amountSize * 0.9 }}>
            {money.symbol}
          </ThemedText>
          <TextInput
            value={amountText}
            onChangeText={(t) => setAmountText(t.replace(/[^0-9.,]/g, ''))}
            placeholder="0.00"
            placeholderTextColor={theme.textSecondary}
            keyboardType="decimal-pad"
            autoFocus={!editing}
            accessibilityLabel="Amount"
            // Size to the digits so the amount stays centered with its currency symbol.
            style={[
              styles.amountInput,
              {
                color: theme.text,
                fontSize: amountSize,
                width: Math.min(column, chars * amountSize * CHAR_WIDTH),
              },
            ]}
          />
        </View>

        <Section
          title="Category"
          action="Manage"
          onAction={() => router.push('/categories')}>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {categoryList.map(({ id: c, ...meta }) => {
              const selected = c === category;
              return (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={meta.label}
                  onPress={() => setCategory(c)}
                  style={[
                    styles.chip,
                    { backgroundColor: selected ? meta.color : theme.backgroundSelected },
                  ]}>
                  <Icon name={meta.icon} size={16} color={selected ? '#FFFFFF' : theme.text} />
                  <ThemedText type="smallBold" style={{ color: selected ? '#FFFFFF' : theme.text }}>
                    {meta.label}
                  </ThemedText>
                </Pressable>
              );
            })}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="New category"
              onPress={() => router.push('/category-editor')}
              style={[styles.chip, styles.newChip, { borderColor: theme.separator }]}>
              <Icon name={{ ios: 'plus', android: 'add' }} size={16} color={theme.tint} />
              <ThemedText type="smallBold" style={{ color: theme.tint }}>
                New
              </ThemedText>
            </Pressable>
          </View>
        </Section>

        <Section style={styles.form}>
          <View style={styles.field}>
            <ThemedText>Title</ThemedText>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={categoryMeta(category).label}
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Title"
              returnKeyType="done"
              style={[inputStyle, styles.alignEnd]}
            />
          </View>
          <View style={[styles.divider, { backgroundColor: theme.separator }]} />
          <View style={styles.field}>
            <ThemedText>Date</ThemedText>
            <DateField value={date} onChange={setDate} maximumDate={new Date()} />
          </View>
          <View style={[styles.divider, { backgroundColor: theme.separator }]} />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Note (optional)"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Note"
            multiline
            style={[inputStyle, styles.note]}
          />
        </Section>

        {editing ? (
          <Pressable
            accessibilityRole="button"
            onPress={remove}
            style={({ pressed }) => [
              styles.deleteButton,
              { backgroundColor: theme.backgroundElement },
              pressed && { opacity: 0.6 },
            ]}>
            <ThemedText type="headline" style={{ color: Brand.negative }}>
              Delete Expense
            </ThemedText>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

function NotFound() {
  const theme = useTheme();
  return (
    <View style={[styles.flex, styles.notFound, { backgroundColor: theme.background }]}>
      <ThemedText type="headline">This expense no longer exists.</ThemedText>
      <Pressable accessibilityRole="button" onPress={close} style={styles.toolbarButton}>
        <ThemedText style={{ color: theme.tint }}>Close</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  notFound: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.two,
    ...sheetColumn,
  },
  toolbarButton: {
    minWidth: 64,
    minHeight: MinTouch,
    justifyContent: 'center',
  },
  toolbarEnd: { alignItems: 'flex-end' },
  content: {
    gap: Spacing.three,
    ...sheetColumn,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.four,
  },
  amountInput: {
    fontWeight: 700,
    fontVariant: ['tabular-nums'],
    padding: 0,
    outlineWidth: 0,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  newChip: { borderWidth: 1, borderStyle: 'dashed' },
  form: { gap: 0, paddingVertical: Spacing.one },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: MinTouch + Spacing.two,
  },
  input: { fontSize: 17, flex: 1, padding: 0, outlineWidth: 0 },
  alignEnd: { textAlign: 'right' },
  divider: { height: StyleSheet.hairlineWidth },
  note: { minHeight: 88, paddingVertical: Spacing.three, textAlignVertical: 'top' },
  deleteButton: {
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.section,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
