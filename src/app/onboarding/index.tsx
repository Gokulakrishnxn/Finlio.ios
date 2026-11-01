import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { FinlioMark } from '@/components/finlio-mark';
import { OnboardingPage, PillButton } from '@/components/onboarding';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Spacing } from '@/constants/theme';
import { signedInWithGoogle } from '@/data/account-store';
import { googleAvailable, signInWithGoogle } from '@/lib/google-auth';

/** Welcome: the first screen after the launch splash, on the brand purple. */
export default function WelcomeScreen() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const google = async () => {
    setMessage(null);
    if (!googleAvailable) {
      setMessage(
        Platform.OS === 'web'
          ? 'Google sign-in works in the iPhone and Android app.'
          : 'Google sign-in isn’t set up in this build yet.',
      );
      return;
    }
    setBusy(true);
    try {
      const profile = await signInWithGoogle();
      if (!profile) return; // cancelled
      await signedInWithGoogle(profile);
      router.push('/onboarding/intro');
    } catch {
      setMessage('Couldn’t sign in with Google. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingPage
      background={Brand.purple}
      footer={
        <>
          <PillButton
            label="Continue with Phone"
            icon={{ ios: 'phone.fill', android: 'call' }}
            color="#FFFFFF"
            textColor="#0B0B0F"
            onPress={() => router.push('/onboarding/phone')}
          />
          <PillButton
            label="Continue with Google"
            icon={{ ios: 'person.crop.circle.fill', android: 'account_circle' }}
            color="rgba(11,11,15,0.28)"
            textColor="#FFFFFF"
            busy={busy}
            onPress={google}
          />
          {message ? (
            <ThemedText type="caption" style={styles.message} accessibilityLiveRegion="polite">
              {message}
            </ThemedText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/onboarding/intro')}
            style={styles.skip}>
            <ThemedText type="smallBold" style={styles.onPurple}>
              Skip for now
            </ThemedText>
          </Pressable>
          <ThemedText type="caption" style={styles.legal}>
            By continuing, you agree to our{' '}
            <ThemedText type="caption" style={styles.link} accessibilityRole="link" onPress={() => router.push('/privacy')}>
              Privacy Policy
            </ThemedText>{' '}
            and{' '}
            <ThemedText type="caption" style={styles.link} accessibilityRole="link" onPress={() => router.push('/terms')}>
              Terms of Use
            </ThemedText>
            .
          </ThemedText>
        </>
      }>
      {/* Decorative rings, the same motif as the Pro card. */}
      <View style={[styles.ring, styles.ringTop]} pointerEvents="none" />
      <View style={[styles.ring, styles.ringBottom]} pointerEvents="none" />

      <View style={styles.hero}>
        <FinlioMark size={88} />
        <ThemedText style={styles.title} accessibilityRole="header">
          Finlio
        </ThemedText>
        <ThemedText style={styles.tagline}>See where your money goes.</ThemedText>
      </View>
    </OnboardingPage>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  title: { color: '#FFFFFF', fontSize: 44, lineHeight: 52, fontWeight: 800, letterSpacing: -0.5 },
  tagline: { color: 'rgba(255,255,255,0.85)', fontSize: 19, lineHeight: 24, textAlign: 'center' },
  ring: { position: 'absolute', borderRadius: 999, borderColor: 'rgba(255,255,255,0.12)' },
  ringTop: { width: 300, height: 300, borderWidth: 36, top: -60, right: -150 },
  ringBottom: { width: 180, height: 180, borderWidth: 24, bottom: 40, left: -110 },
  onPurple: { color: '#FFFFFF' },
  message: { color: '#FFFFFF', textAlign: 'center' },
  skip: { minHeight: MinTouch, alignItems: 'center', justifyContent: 'center' },
  legal: { color: 'rgba(255,255,255,0.75)', textAlign: 'center', paddingHorizontal: Spacing.three },
  link: { color: '#FFFFFF', fontWeight: 600, textDecorationLine: 'underline' },
});
