import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { setCurrency, useAccount } from '@/data/account-store';
import { currencies, currencyInfo, popularCurrencies, type CurrencyInfo } from '@/data/currencies';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { currencySymbol } from '@/lib/format';

const close = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

const popular = popularCurrencies.map((code) => currencyInfo(code)).filter((c): c is CurrencyInfo => !!c);

const matches = (c: CurrencyInfo, q: string) =>
  c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.region.toLowerCase().includes(q);

export default function CurrencyScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { currency } = useAccount();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const sections = q
    ? [{ title: 'Results', data: currencies.filter((c) => matches(c, q)) }]
    : [
        { title: 'Popular', data: popular },
        { title: 'All Currencies', data: currencies },
      ];

  const choose = async (code: string) => {
    await setCurrency(code);
    close();
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <View style={styles.toolbarSide} />
        <ThemedText type="headline" accessibilityRole="header">
          Currency
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={close} style={[styles.toolbarSide, styles.end]}>
          <ThemedText type="headline" style={{ color: theme.tint }}>
            Done
          </ThemedText>
        </Pressable>
      </View>

      <View style={[styles.searchColumn, sides]}>
        <View style={[styles.search, { backgroundColor: theme.backgroundElement }]}>
          <Icon name={{ ios: 'magnifyingglass', android: 'search' }} size={16} color={theme.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search currency or country"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Search currencies"
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={[styles.searchInput, { color: theme.text }]}
          />
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item, i) => `${item.code}-${i}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        initialNumToRender={24}
        contentContainerStyle={[styles.list, sides, { paddingBottom: insets.bottom + Spacing.five }]}
        ListHeaderComponent={
          <ThemedText type="caption" themeColor="textSecondary" style={styles.note}>
            Changes how amounts are shown. Existing expenses keep their numbers and aren’t converted.
          </ThemedText>
        }
        ListEmptyComponent={
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            No currency matches “{query.trim()}”.
          </ThemedText>
        }
        renderSectionHeader={({ section }) =>
          section.data.length ? (
            <ThemedText type="caption" themeColor="textSecondary" style={styles.sectionHeader}>
              {section.title.toUpperCase()}
            </ThemedText>
          ) : null
        }
        renderItem={({ item, index, section }) => {
          const selected = item.code === currency;
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${item.name}, ${item.region}, ${item.code}`}
              onPress={() => void choose(item.code)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
                first && styles.firstRow,
                last && styles.lastRow,
              ]}>
              <ThemedText style={styles.flag} accessible={false}>
                {item.flag}
              </ThemedText>
              <View style={[styles.rowText, !last && { borderBottomColor: theme.separator }, !last && styles.divider]}>
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1}>{item.name}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                    {item.code} · {item.region}
                  </ThemedText>
                </View>
                <ThemedText themeColor="textSecondary" style={styles.symbol}>
                  {currencySymbol(item.code)}
                </ThemedText>
                <View style={styles.check}>
                  {selected ? (
                    <Icon name={{ ios: 'checkmark', android: 'check' }} size={16} color={theme.tint} />
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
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
  toolbarSide: { minWidth: 64, minHeight: MinTouch, justifyContent: 'center' },
  end: { alignItems: 'flex-end' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    minHeight: 40,
    borderRadius: Radius.pill,
  },
  searchInput: { flex: 1, fontSize: 17, paddingVertical: Spacing.two, outlineWidth: 0 },
  searchColumn: { ...sheetColumn },
  list: { ...sheetColumn },
  note: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three },
  empty: { textAlign: 'center', paddingTop: Spacing.five },
  sectionHeader: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
    letterSpacing: 0.4,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: Spacing.three, minHeight: 56 },
  firstRow: { borderTopLeftRadius: Radius.section, borderTopRightRadius: Radius.section },
  lastRow: { borderBottomLeftRadius: Radius.section, borderBottomRightRadius: Radius.section },
  flag: { fontSize: 26, lineHeight: 32, width: 36 },
  rowText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    alignSelf: 'stretch',
    paddingVertical: Spacing.two,
    paddingRight: Spacing.three,
    marginLeft: Spacing.two,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth },
  symbol: { minWidth: 28, textAlign: 'right' },
  check: { width: 20, alignItems: 'flex-end' },
});
