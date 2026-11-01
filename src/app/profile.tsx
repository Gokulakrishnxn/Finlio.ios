import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, pickProfilePhoto } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Spacing } from '@/constants/theme';
import { removeProfilePhoto, updateProfile, useAccount, type Profile } from '@/data/account-store';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

export default function ProfileScreen() {
  const { ready, profile } = useAccount();
  // Start the form from the saved profile, not the defaults.
  if (!ready) return null;
  return <ProfileForm profile={profile} />;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email ?? '');

  const trimmed = name.trim();
  const canSave = trimmed.length > 0;

  const save = async () => {
    if (!canSave) return;
    await updateProfile({ name: trimmed, email: email.trim() || undefined });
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
        <Pressable accessibilityRole="button" onPress={close} style={styles.toolbarButton}>
          <ThemedText style={{ color: theme.tint }}>Cancel</ThemedText>
        </Pressable>
        <ThemedText type="headline" accessibilityRole="header">
          Profile
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          disabled={!canSave}
          onPress={save}
          style={[styles.toolbarButton, styles.toolbarEnd]}>
          <ThemedText type="headline" style={{ color: canSave ? theme.tint : theme.textSecondary }}>
            Save
          </ThemedText>
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, sides, { paddingBottom: insets.bottom + Spacing.five }]}>
        <View style={styles.photo}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={profile.photoUri ? 'Change profile photo' : 'Add profile photo'}
            onPress={() => void pickProfilePhoto()}>
            <Avatar name={trimmed || profile.name} uri={profile.photoUri} size={112} editable />
          </Pressable>
          <View style={styles.photoActions}>
            <Pressable accessibilityRole="button" onPress={() => void pickProfilePhoto()} hitSlop={8}>
              <ThemedText type="link" style={{ color: theme.tint }}>
                {profile.photoUri ? 'Change Photo' : 'Add Photo'}
              </ThemedText>
            </Pressable>
            {profile.photoUri ? (
              <Pressable accessibilityRole="button" onPress={() => void removeProfilePhoto()} hitSlop={8}>
                <ThemedText type="link" style={{ color: Brand.negative }}>
                  Remove
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
        </View>

        <Section style={styles.form}>
          <View style={styles.field}>
            <ThemedText>Name</ThemedText>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Name"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              style={[styles.input, { color: theme.text }]}
            />
          </View>
          <View style={[styles.divider, { backgroundColor: theme.separator }]} />
          <View style={styles.field}>
            <ThemedText>Email</ThemedText>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Optional"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Email"
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={save}
              style={[styles.input, { color: theme.text }]}
            />
          </View>
        </Section>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.note}>
          Your profile stays on this device. Your name is used to greet you on Home.
        </ThemedText>
      </ScrollView>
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
  content: { ...sheetColumn, gap: Spacing.three },
  photo: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.four },
  photoActions: { flexDirection: 'row', gap: Spacing.four },
  form: { gap: 0, paddingVertical: Spacing.one },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: MinTouch + Spacing.two,
  },
  input: { fontSize: 17, flex: 1, padding: 0, textAlign: 'right', outlineWidth: 0 },
  divider: { height: StyleSheet.hairlineWidth },
  note: { paddingHorizontal: Spacing.three },
});
