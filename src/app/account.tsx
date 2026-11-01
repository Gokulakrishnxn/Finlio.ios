import { router } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { PrimaryButton, SignInForm, TextButton } from '@/components/sign-in-form';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { signOut, useAuth } from '@/data/auth-store';
import { syncNow, useSyncState, type SyncState } from '@/data/cloud-sync';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { confirm } from '@/lib/confirm';
import { formatTime, relativeDay } from '@/lib/format';
import { cloudConfigured } from '@/lib/supabase';

const close = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

/** Sign in with an emailed link to share split bills, and see how sync is doing. */
export default function AccountScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const auth = useAuth();

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <View style={styles.toolbarButton} />
        <ThemedText type="headline" accessibilityRole="header">
          Cloud sync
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
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          styles.content,
          sides,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}>
        <View style={styles.hero}>
          <View style={[styles.heroIcon, { backgroundColor: `${Brand.purple}26` }]}>
            <Icon name={{ ios: 'icloud.fill', android: 'cloud' }} size={30} color={Brand.purple} />
          </View>
          <ThemedText type="section" style={styles.center}>
            Share your split bills
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Sign in to share bills with friends and see them on every device. Your expenses, bank
            messages and emails stay on this phone.
          </ThemedText>
        </View>

        {!cloudConfigured ? (
          <ThemedText
            themeColor="textSecondary"
            style={[styles.notice, { backgroundColor: theme.backgroundElement }]}>
            Cloud backup is coming soon. Your bills are saved on this phone in the meantime.
          </ThemedText>
        ) : !auth.ready ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : auth.userId ? (
          <SignedIn email={auth.email} />
        ) : (
          <SignInForm linkError={auth.linkError} />
        )}
      </ScrollView>
    </View>
  );
}

function syncLabel(sync: SyncState): string {
  switch (sync.status) {
    case 'syncing':
      return 'Syncing…';
    case 'synced':
      return sync.at
        ? `Synced ${relativeDay(sync.at).toLowerCase()} at ${formatTime(sync.at)}`
        : 'Synced';
    case 'error':
      return 'Couldn’t sync';
    default:
      return 'Waiting to sync';
  }
}

function SignedIn({ email }: { email?: string }) {
  const theme = useTheme();
  const sync = useSyncState();

  const leave = async () => {
    const ok = await confirm(
      'Sign out?',
      'Your bills stay on this phone. Sign in again to keep syncing them.',
      'Sign Out',
    );
    if (ok) await signOut();
  };

  return (
    <View style={styles.form}>
      <Section style={styles.rows}>
        <Row label="Signed in as" value={email ?? 'Your account'} />
        <View style={[styles.divider, { backgroundColor: theme.separator }]} />
        <Row
          label="Split bills"
          value={syncLabel(sync)}
          color={sync.status === 'error' ? Brand.negative : undefined}
        />
      </Section>
      {sync.status === 'error' && sync.error ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.note}>
          {sync.error}
        </ThemedText>
      ) : null}
      <PrimaryButton
        label="Sync now"
        busy={sync.status === 'syncing'}
        onPress={() => void syncNow()}
      />
      <TextButton label="Sign out" color={Brand.negative} onPress={leave} />
    </View>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}, ${value}`}>
      <ThemedText>{label}</ThemedText>
      <ThemedText
        themeColor="textSecondary"
        numberOfLines={1}
        style={[styles.rowValue, color ? { color } : null]}>
        {value}
      </ThemedText>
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
  toolbarButton: { minWidth: 64, minHeight: MinTouch, justifyContent: 'center' },
  toolbarEnd: { alignItems: 'flex-end' },
  content: { ...sheetColumn, gap: Spacing.four },
  hero: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.four },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  center: { textAlign: 'center' },
  notice: { padding: Spacing.three, borderRadius: Radius.section, overflow: 'hidden' },
  loading: { paddingVertical: Spacing.four },
  form: { gap: Spacing.three },
  rows: { gap: 0, paddingVertical: Spacing.one },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: MinTouch + Spacing.two,
  },
  rowValue: { flexShrink: 1, textAlign: 'right' },
  divider: { height: StyleSheet.hairlineWidth },
  note: { paddingHorizontal: Spacing.three },
});
