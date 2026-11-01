import { router } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useCategories, type CategoryInfo } from '@/data/category-store';
import { useExpenses } from '@/data/expenses-store';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/settings'));
const newCategory = () => router.push('/category-editor');

/** Settings → Categories: the user's own categories (editable) and the built-ins. */
export default function CategoriesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { list } = useCategories();
  const { items } = useExpenses();

  const counts = new Map<string, number>();
  for (const item of items) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  const custom = list.filter((c) => c.custom);
  const builtin = list.filter((c) => !c.custom);

  const row = (c: CategoryInfo) => (
    <CategoryRow
      key={c.id}
      category={c}
      count={counts.get(c.id) ?? 0}
      onPress={
        c.custom
          ? () => router.push({ pathname: '/category-editor', params: { id: c.id } })
          : undefined
      }
    />
  );

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New category"
          onPress={newCategory}
          style={styles.toolbarButton}>
          <Icon name={{ ios: 'plus', android: 'add' }} size={20} color={theme.tint} />
        </Pressable>
        <ThemedText type="headline" accessibilityRole="header">
          Categories
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={close}
          style={[styles.toolbarButton, styles.toolbarEnd]}>
          <ThemedText type="headline" style={{ color: theme.tint }}>
            Done
          </ThemedText>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          sides,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}>
        <Section title="Your categories">
          {custom.map(row)}
          <Pressable
            accessibilityRole="button"
            onPress={newCategory}
            style={({ pressed }) => [
              styles.add,
              { borderColor: theme.separator },
              pressed && styles.pressed,
            ]}>
            <Icon name={{ ios: 'plus', android: 'add' }} size={16} color={theme.tint} />
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              New Category
            </ThemedText>
          </Pressable>
          {custom.length ? null : (
            <ThemedText type="caption" themeColor="textSecondary">
              Make your own, like Pets, Coffee or Kids, with a colour and icon.
            </ThemedText>
          )}
        </Section>

        <Section title="Built-in">{builtin.map(row)}</Section>
      </ScrollView>
    </View>
  );
}

function CategoryRow({
  category,
  count,
  onPress,
}: {
  category: CategoryInfo;
  count: number;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const detail = `${count} ${count === 1 ? 'expense' : 'expenses'}`;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${category.label}, ${detail}`}
      accessibilityHint={onPress ? 'Edits this category' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.badge, { backgroundColor: category.color }]}>
        <Icon name={category.icon} size={16} color="#FFFFFF" />
      </View>
      <ThemedText type="smallBold" style={styles.flex} numberOfLines={1}>
        {category.label}
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {detail}
      </ThemedText>
      {onPress ? (
        <Icon
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={13}
          color={theme.textSecondary}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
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
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: MinTouch },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  pressed: { opacity: 0.6 },
});
