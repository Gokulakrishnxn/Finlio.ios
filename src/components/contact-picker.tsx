import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { initials } from '@/components/avatar';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import {
  chooseSharedContacts,
  ContactsAccessError,
  contactsAvailable,
  readContacts,
  type DeviceContact,
} from '@/lib/device-contacts';
import { cleanName, memberColors } from '@/lib/split';

const PAGE = 40;
const INK = '#0B0B0F';

/** Opens the contact picker. Hidden where the address book isn’t available. */
export function AddFromContacts({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  if (!contactsAvailable) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add from contacts"
      onPress={onPress}
      style={({ pressed }) => [
        styles.contactsButton,
        { borderColor: theme.separator },
        pressed && styles.pressed,
      ]}>
      <Icon
        name={{ ios: 'person.crop.circle.badge.plus', android: 'person_add' }}
        size={18}
        color={theme.text}
      />
      <ThemedText type="smallBold">Add from contacts</ThemedText>
    </Pressable>
  );
}

type Status = 'loading' | 'ready' | 'denied' | 'error';

/** Searchable list of contacts. Calls `onAdd` with the people who were selected. */
export function ContactPicker({
  visible,
  takenNames,
  onClose,
  onAdd,
}: {
  visible: boolean;
  takenNames: string[];
  onClose: () => void;
  onAdd: (people: { name: string; phone?: string }[]) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<DeviceContact[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [hasMore, setHasMore] = useState(false);
  const [limited, setLimited] = useState(false);
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState<Map<string, DeviceContact>>(new Map());
  const generation = useRef(0);
  const offsetRef = useRef(0);
  const loadingMore = useRef(false);

  useEffect(() => {
    if (!visible) return;
    const gen = ++generation.current;
    const handle = setTimeout(() => {
      setRows([]);
      setStatus('loading');
      void (async () => {
        try {
          const page = await readContacts({ name: query, offset: 0, limit: PAGE });
          if (generation.current !== gen) return;
          setRows(page.people);
          offsetRef.current = page.fetched;
          setHasMore(page.hasMore);
          setLimited(page.limited);
          setStatus('ready');
        } catch (error) {
          if (generation.current !== gen) return;
          setRows([]);
          setHasMore(false);
          setStatus(error instanceof ContactsAccessError ? 'denied' : 'error');
        }
      })();
    }, query ? 200 : 0);
    return () => {
      clearTimeout(handle);
      generation.current += 1;
    };
  }, [visible, query, reload]);

  const close = () => {
    setSelected(new Map());
    setQuery('');
    setRows([]);
    setHasMore(false);
    setStatus('loading');
    onClose();
  };

  const taken = new Set(takenNames.map((name) => cleanName(name).toLowerCase()).filter(Boolean));

  const loadMore = async () => {
    if (!hasMore || loadingMore.current || status !== 'ready') return;
    loadingMore.current = true;
    const gen = generation.current;
    try {
      const page = await readContacts({ name: query, offset: offsetRef.current, limit: PAGE });
      if (generation.current !== gen) return;
      offsetRef.current += page.fetched;
      setHasMore(page.hasMore);
      setRows((current) => {
        const seen = new Set(current.map((person) => person.id));
        return [...current, ...page.people.filter((person) => !seen.has(person.id))];
      });
    } catch {
      if (generation.current === gen) setHasMore(false);
    } finally {
      loadingMore.current = false;
    }
  };

  const chooseMore = async () => {
    const result = await chooseSharedContacts();
    if (result === 'unavailable') setLimited(false);
    if (result === 'added') setReload((n) => n + 1);
  };

  const add = () => {
    onAdd([...selected.values()].map(({ name, phone }) => ({ name, ...(phone ? { phone } : {}) })));
    close();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={close}
      statusBarTranslucent>
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <View
          style={[
            styles.toolbar,
            sides,
            { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
          ]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            style={styles.toolbarButton}>
            <Icon name={{ ios: 'xmark', android: 'close' }} size={18} color={theme.text} />
          </Pressable>
          <ThemedText type="headline" accessibilityRole="header" style={styles.toolbarTitle}>
            Contacts
          </ThemedText>
          <View style={styles.toolbarButton} />
        </View>

        <View style={[sides, styles.searchWrap]}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search contacts"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Search contacts"
            autoCapitalize="words"
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
        </View>

        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          extraData={selected}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.4}
          contentContainerStyle={[styles.list, sides, rows.length === 0 && styles.listEmpty]}
          ListEmptyComponent={
            <Empty
              status={status}
              query={query}
              limited={limited}
              onRetry={() => setReload((n) => n + 1)}
              onSettings={() => void Linking.openSettings()}
              onChoose={() => void chooseMore()}
            />
          }
          ListFooterComponent={
            rows.length ? (
              <View style={styles.footerExtra}>
                {hasMore ? <ActivityIndicator color={theme.textSecondary} /> : null}
                {limited ? (
                  <Pressable accessibilityRole="button" onPress={() => void chooseMore()} hitSlop={8}>
                    <ThemedText type="smallBold" style={{ color: theme.tint }}>
                      Choose contacts to share
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const blocked = taken.has(item.name.toLowerCase());
            const on = selected.has(item.id);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: blocked }}
                accessibilityLabel={blocked ? `${item.name}, already added` : item.name}
                disabled={blocked}
                onPress={() =>
                  setSelected((current) => {
                    const next = new Map(current);
                    if (next.has(item.id)) next.delete(item.id);
                    else next.set(item.id, item);
                    return next;
                  })
                }
                style={[styles.row, blocked && styles.disabled]}>
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: memberColors[index % memberColors.length] },
                  ]}>
                  <ThemedText style={styles.initials}>{initials(item.name)}</ThemedText>
                </View>
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1}>{item.name}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                    {blocked ? 'Added' : (item.phone ?? 'No phone number')}
                  </ThemedText>
                </View>
                {on ? (
                  <Icon
                    name={{ ios: 'checkmark.circle.fill', android: 'check_circle' }}
                    size={22}
                    color={theme.tint}
                  />
                ) : (
                  <View style={[styles.ring, { borderColor: theme.separator }]} />
                )}
              </Pressable>
            );
          }}
        />

        <View style={[styles.footer, sides, { paddingBottom: insets.bottom + Spacing.three }]}>
          <Pressable
            accessibilityRole="button"
            disabled={selected.size === 0}
            onPress={add}
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: theme.text },
              selected.size === 0 && styles.disabled,
              pressed && styles.pressed,
            ]}>
            <ThemedText type="headline" style={{ color: theme.background }}>
              {selected.size
                ? `Add ${selected.size} ${selected.size === 1 ? 'person' : 'people'}`
                : 'Add people'}
            </ThemedText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Empty({
  status,
  query,
  limited,
  onRetry,
  onSettings,
  onChoose,
}: {
  status: Status;
  query: string;
  limited: boolean;
  onRetry: () => void;
  onSettings: () => void;
  onChoose: () => void;
}) {
  const theme = useTheme();
  if (status === 'loading') {
    return <ActivityIndicator color={theme.textSecondary} style={styles.empty} />;
  }
  if (status === 'denied') {
    return (
      <View style={styles.empty}>
        <ThemedText type="headline">Contacts are off</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Finlio needs access to add people from your contacts. You can turn it on in Settings.
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={onSettings} hitSlop={8}>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            Open Settings
          </ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Try again
          </ThemedText>
        </Pressable>
      </View>
    );
  }
  if (status === 'error') {
    return (
      <View style={styles.empty}>
        <ThemedText type="headline">Couldn’t read contacts</ThemedText>
        <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            Try again
          </ThemedText>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.empty}>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {query.trim()
          ? 'No contacts match that search.'
          : limited
            ? 'Choose which contacts Finlio can add to this bill.'
            : 'No contacts on this phone.'}
      </ThemedText>
      {limited && !query.trim() ? (
        <Pressable accessibilityRole="button" onPress={onChoose} hitSlop={8}>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            Choose contacts to share
          </ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...sheetColumn,
  },
  toolbarButton: { minWidth: MinTouch, minHeight: MinTouch, justifyContent: 'center' },
  toolbarTitle: { flex: 1, textAlign: 'center' },
  searchWrap: { ...sheetColumn, paddingBottom: Spacing.two },
  search: {
    minHeight: MinTouch,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    fontSize: 17,
  },
  list: { ...sheetColumn, paddingBottom: Spacing.three },
  listEmpty: { flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouch + Spacing.two,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { color: INK, fontSize: 15, lineHeight: 18, fontWeight: 700 },
  ring: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5 },
  empty: { alignItems: 'center', gap: Spacing.three, padding: Spacing.four, marginTop: Spacing.five },
  center: { textAlign: 'center' },
  footerExtra: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.three },
  footer: { ...sheetColumn, paddingTop: Spacing.two },
  contactsButton: {
    minHeight: MinTouch,
    borderWidth: 1.5,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  primary: {
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
