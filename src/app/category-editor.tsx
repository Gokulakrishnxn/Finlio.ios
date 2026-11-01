import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import {
  addCategory,
  categoryColors,
  categoryIcons,
  deleteCategory,
  nameTaken,
  updateCategory,
  useCategories,
  type CategoryInfo,
} from '@/data/category-store';
import { confirm } from '@/lib/confirm';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/categories'));
const sameIcon = (a: IconName, b: IconName) => a.ios === b.ios && a.android === b.android;
const ICON_CELL = 52;
const MAX_NAME = 24;

/** `/category-editor` makes a category; `/category-editor?id=…` edits a custom one. */
export default function CategoryEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ready, list } = useCategories();
  if (!id) return <Editor />;
  if (!ready) return null;
  const existing = list.find((c) => c.id === id && c.custom);
  return existing ? <Editor key={id} existing={existing} /> : <Editor />;
}

function Editor({ existing }: { existing?: CategoryInfo }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const [label, setLabel] = useState(existing?.label ?? '');
  const [color, setColor] = useState(existing?.color ?? categoryColors[5]);
  const [icon, setIcon] = useState<IconName>(existing?.icon ?? categoryIcons[0]);
  const [saving, setSaving] = useState(false);

  const clean = label.trim();
  const taken = !!clean && nameTaken(clean, existing?.id);
  const canSave = !!clean && !taken && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      if (existing) await updateCategory(existing.id, { label: clean, color, icon });
      else await addCategory({ label: clean, color, icon });
      close();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm(
      `Delete “${existing.label}”?`,
      'Its expenses move to Other. This can’t be undone.',
      'Delete',
    );
    if (!ok) return;
    await deleteCategory(existing.id);
    close();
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
          <ThemedText style={{ color: theme.tint }}>Cancel</ThemedText>
        </Pressable>
        <ThemedText type="headline" accessibilityRole="header">
          {existing ? 'Edit Category' : 'New Category'}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          disabled={!canSave}
          onPress={save}
          style={[styles.toolbarButton, styles.toolbarEnd]}>
          <ThemedText type="headline" style={{ color: canSave ? theme.tint : theme.textSecondary }}>
            {existing ? 'Save' : 'Add'}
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
        <View style={styles.preview}>
          <View style={[styles.previewBadge, { backgroundColor: color }]}>
            <Icon name={icon} size={36} color="#FFFFFF" />
          </View>
          <ThemedText type="headline" numberOfLines={1}>
            {clean || 'Category name'}
          </ThemedText>
        </View>

        <Section>
          <TextInput
            value={label}
            onChangeText={(t) => setLabel(t.slice(0, MAX_NAME))}
            placeholder="Name, e.g. Pets or Coffee"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Category name"
            autoFocus={!existing}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={save}
            style={[styles.input, { color: theme.text }]}
          />
          {taken ? (
            <ThemedText type="caption" style={{ color: Brand.negative }}>
              You already have a category with this name.
            </ThemedText>
          ) : null}
        </Section>

        <Section title="Colour">
          <View style={styles.wrap} accessibilityRole="radiogroup">
            {categoryColors.map((c) => {
              const selected = c === color;
              return (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Colour ${c}`}
                  onPress={() => setColor(c)}
                  style={[styles.swatchRing, { borderColor: selected ? c : 'transparent' }]}>
                  <View style={[styles.swatch, { backgroundColor: c }]} />
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Icon">
          <View style={styles.wrap} accessibilityRole="radiogroup">
            {categoryIcons.map((i) => {
              const selected = sameIcon(i, icon);
              return (
                <Pressable
                  key={i.ios}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={i.android.replace(/_/g, ' ')}
                  onPress={() => setIcon(i)}
                  style={({ pressed }) => [
                    styles.iconCell,
                    { backgroundColor: selected ? color : theme.backgroundSelected },
                    pressed && styles.pressed,
                  ]}>
                  <Icon name={i} size={22} color={selected ? '#FFFFFF' : theme.text} />
                </Pressable>
              );
            })}
          </View>
        </Section>

        {existing ? (
          <Pressable
            accessibilityRole="button"
            onPress={remove}
            style={({ pressed }) => [
              styles.deleteButton,
              { backgroundColor: theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="headline" style={{ color: Brand.negative }}>
              Delete Category
            </ThemedText>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.two,
    ...sheetColumn,
  },
  toolbarButton: { minWidth: 64, minHeight: MinTouch, justifyContent: 'center' },
  toolbarEnd: { alignItems: 'flex-end' },
  content: { ...sheetColumn, gap: Spacing.three },
  preview: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.three },
  previewBadge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: { fontSize: 17, minHeight: MinTouch, padding: 0, outlineWidth: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  swatchRing: {
    width: MinTouch,
    height: MinTouch,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  iconCell: {
    width: ICON_CELL,
    height: ICON_CELL,
    borderRadius: 16,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  deleteButton: {
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.section,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
