import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { PrimaryButton, SignInForm } from '@/components/sign-in-form';
import { MemberAvatar } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { completeOnboarding, useAccount } from '@/data/account-store';
import { useAuth } from '@/data/auth-store';
import { joinBill, previewInvite, type InvitePreview } from '@/data/bill-invites';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { groupKinds, memberColors, type GroupKind } from '@/lib/split';
import { cloudConfigured } from '@/lib/supabase';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Where a join link lands: see the bill, sign in, pick your name, and join. */
export default function JoinScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { token } = useLocalSearchParams<{ token: string }>();
  const auth = useAuth();
  const { onboarded } = useAccount();
  // undefined while loading, null when the link no longer works.
  const [preview, setPreview] = useState<InvitePreview | null>();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Signing in changes whether the user is already on the bill.
  useEffect(() => {
    if (!token || !auth.ready) return;
    let live = true;
    previewInvite(token)
      .then((result) => {
        if (!live) return;
        setLoadError(null);
        setPreview(result);
      })
      .catch(() => live && setLoadError('Couldn’t load the invite. Check your connection.'));
    return () => {
      live = false;
    };
  }, [token, auth.ready, auth.userId]);

  const open = async (billId: string) => {
    // A friend who came straight from the link skips the welcome screens.
    if (!onboarded) await completeOnboarding();
    router.replace({ pathname: '/split/[id]', params: { id: billId } });
  };

  const join = async (memberId: string | null) => {
    if (!token || joining) return;
    setJoining(memberId ?? 'new');
    setError(null);
    const result = await joinBill(token, memberId);
    setJoining(null);
    if ('error' in result) setError(result.error);
    else await open(result.billId);
  };

  const kind = preview ? groupKinds[preview.kind as GroupKind] : undefined;
  const unclaimed = preview?.people.filter((p) => !p.taken) ?? [];

  let body: ReactNode;
  if (!cloudConfigured) {
    body = <Notice text="Shared bills aren’t available in this build yet." />;
  } else if (loadError) {
    body = <Notice text={loadError} />;
  } else if (preview === undefined || !auth.ready) {
    body = <ActivityIndicator style={styles.loading} color={theme.textSecondary} />;
  } else if (preview === null) {
    body = (
      <Notice text="This invite link has expired, or the bill was deleted. Ask for a new one." />
    );
  } else if (!auth.userId) {
    body = (
      <View style={styles.gap}>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Sign in with your email to join. No password needed.
        </ThemedText>
        <SignInForm linkError={auth.linkError} returnPath={`join/${token}`} />
      </View>
    );
  } else if (preview.joined) {
    body = (
      <View style={styles.gap}>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          You’re already on this bill.
        </ThemedText>
        <PrimaryButton label="Open the bill" onPress={() => void open(preview.billId)} />
      </View>
    );
  } else {
    body = (
      <View style={styles.gap}>
        <ThemedText type="headline">Which one are you?</ThemedText>
        <View style={[styles.list, { backgroundColor: theme.backgroundElement }]}>
          {unclaimed.map((person, i) => (
            <PersonRow
              key={person.id}
              name={person.name}
              color={memberColors[(i + 1) % memberColors.length]}
              busy={joining === person.id}
              onPress={() => void join(person.id)}
            />
          ))}
          <PersonRow
            name="I’m not on the list"
            busy={joining === 'new'}
            onPress={() => void join(null)}
          />
        </View>
        <ThemedText type="caption" themeColor="textSecondary">
          Your shares on the bill become yours, and you can add expenses and payments.
        </ThemedText>
      </View>
    );
  }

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
          accessibilityLabel="Close"
          onPress={close}
          style={styles.toolbarButton}>
          <Icon name={{ ios: 'xmark', android: 'close' }} size={18} color={theme.text} />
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
            <ThemedText style={styles.emoji}>{kind?.emoji ?? '👥'}</ThemedText>
          </View>
          <ThemedText type="section" style={styles.center} accessibilityRole="header">
            {preview ? preview.billName : 'Join a split bill'}
          </ThemedText>
          {preview ? (
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {preview.ownerName} invited you to split this bill on Finlio.
            </ThemedText>
          ) : null}
        </View>
        {body}
        {error ? (
          <ThemedText
            type="small"
            accessibilityLiveRegion="polite"
            style={[styles.center, { color: Brand.negative }]}>
            {error}
          </ThemedText>
        ) : null}
      </ScrollView>
    </View>
  );
}

function PersonRow({
  name,
  color,
  busy,
  onPress,
}: {
  name: string;
  color?: string;
  busy: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={color ? `I’m ${name}` : name}
      onPress={onPress}
      style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
      {color ? (
        <MemberAvatar member={{ id: name, name, color }} size={36} />
      ) : (
        <View style={[styles.newAvatar, { backgroundColor: theme.backgroundSelected }]}>
          <Icon name={{ ios: 'plus', android: 'add' }} size={16} color={theme.text} />
        </View>
      )}
      <ThemedText style={styles.flex} numberOfLines={1}>
        {name}
      </ThemedText>
      {busy ? <ActivityIndicator color={theme.textSecondary} /> : null}
    </Pressable>
  );
}

function Notice({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <ThemedText
      themeColor="textSecondary"
      style={[styles.notice, styles.center, { backgroundColor: theme.backgroundElement }]}>
      {text}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: { flexDirection: 'row', paddingBottom: Spacing.two, ...sheetColumn },
  toolbarButton: { minWidth: MinTouch, minHeight: MinTouch, justifyContent: 'center' },
  content: { ...sheetColumn, gap: Spacing.four },
  hero: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.three },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  emoji: { fontSize: 30, lineHeight: 36 },
  center: { textAlign: 'center' },
  gap: { gap: Spacing.three },
  loading: { paddingVertical: Spacing.four },
  notice: { padding: Spacing.three, borderRadius: Radius.section, overflow: 'hidden' },
  list: { borderRadius: Radius.section, borderCurve: 'continuous', overflow: 'hidden' },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouch + Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  newAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
});
