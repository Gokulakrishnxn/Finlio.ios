import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { OnboardingPage, PillButton } from '@/components/onboarding';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { phoneAuthAvailable, sendPhoneCode } from '@/lib/phone-auth';

const COUNTRY_CODE = '+91';

/** "Continue with Phone": number entry before the SMS code. */
export default function PhoneScreen() {
  const theme = useTheme();
  const [number, setNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const digits = number.replace(/\D/g, '');
  const valid = digits.length >= 10;

  const send = async () => {
    setError(null);
    setBusy(true);
    try {
      await sendPhoneCode(`${COUNTRY_CODE}${digits}`);
    } catch {
      setError('Couldn’t send the code. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <OnboardingPage
        footer={
          <>
            {!phoneAuthAvailable ? (
              <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
                Phone sign-in is coming soon. Use Google or skip for now.
              </ThemedText>
            ) : null}
            {error ? (
              <ThemedText type="caption" style={[styles.center, styles.error]} accessibilityLiveRegion="polite">
                {error}
              </ThemedText>
            ) : null}
            <PillButton
              label="Send Code"
              color={theme.inverse}
              textColor={theme.onInverse}
              busy={busy}
              disabled={!phoneAuthAvailable || !valid}
              onPress={send}
            />
          </>
        }>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={[styles.back, { backgroundColor: theme.backgroundElement }]}>
          <Icon name={{ ios: 'chevron.left', android: 'arrow_back' }} size={18} color={theme.text} />
        </Pressable>

        <ThemedText type="title" style={styles.title} accessibilityRole="header">
          What’s your number?
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          We’ll text you a code to confirm it’s you.
        </ThemedText>

        <View style={[styles.field, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="headline">{COUNTRY_CODE}</ThemedText>
          <View style={[styles.divider, { backgroundColor: theme.separator }]} />
          <TextInput
            value={number}
            onChangeText={setNumber}
            placeholder="Mobile number"
            placeholderTextColor={theme.textSecondary}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            autoFocus
            maxLength={15}
            accessibilityLabel="Mobile number"
            style={[styles.input, { color: theme.text }]}
          />
        </View>
      </OnboardingPage>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  back: {
    width: MinTouch,
    height: MinTouch,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.four,
  },
  title: { marginBottom: Spacing.two },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.four,
    paddingHorizontal: Spacing.four,
    minHeight: 60,
    borderRadius: Radius.section,
  },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginVertical: Spacing.three },
  // The rounded field already shows focus; drop the browser's outline on web.
  input: { flex: 1, fontSize: 20, fontWeight: 600, paddingVertical: Spacing.three, outlineWidth: 0 },
  center: { textAlign: 'center' },
  error: { color: '#E5484D' },
});
