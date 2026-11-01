import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { OnboardingPage, PillButton } from '@/components/onboarding';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { completeOnboarding, startTrial } from '@/data/account-store';
import { useTheme } from '@/hooks/use-theme';
import { PRO_PRICE_INR, TRIAL_DAYS } from '@/lib/subscription';

const DAY = 86_400_000;
const price = `₹${PRO_PRICE_INR}`;
const shortDate = (date: Date) => date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** Free-week offer: a timeline of what happens when, then the start button. */
export default function TrialScreen() {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [now] = useState(Date.now);
  // Store subscriptions must be cancelled 24 hours before the trial ends.
  const lastCancelDay = new Date(now + (TRIAL_DAYS - 1) * DAY);
  const proBegins = new Date(now + TRIAL_DAYS * DAY);

  const steps: { icon: IconName; title: string; body: string; done?: boolean }[] = [
    {
      icon: { ios: 'checkmark', android: 'check' },
      title: 'Finlio is set up',
      body: 'Your account is ready on this device.',
      done: true,
    },
    {
      icon: { ios: 'lock.open.fill', android: 'lock_open' },
      title: 'Today: unlock Pro',
      body: 'Imports, insights and every Pro feature, free.',
    },
    {
      icon: { ios: 'calendar', android: 'calendar_month' },
      title: `${shortDate(lastCancelDay)}: last day to cancel`,
      body: 'Cancel in Settings before then and you pay nothing.',
    },
    {
      icon: { ios: 'star.fill', android: 'star' },
      title: `${shortDate(proBegins)}: Pro begins`,
      body: `${price}/month after your free week.`,
    },
  ];

  const finish = async (withTrial: boolean) => {
    setBusy(true);
    try {
      if (withTrial) await startTrial();
      await completeOnboarding();
      // The root layout swaps to the app once onboarding is complete.
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingPage
      footer={
        <View style={[styles.offer, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="headline" style={styles.center}>
            Try free for {TRIAL_DAYS} days, then {price}/month
          </ThemedText>
          <PillButton
            label="Start Your Free Week"
            color={theme.text}
            textColor={theme.background}
            busy={busy}
            onPress={() => finish(true)}
          />
          <View style={styles.noPayment}>
            <Icon name={{ ios: 'checkmark', android: 'check' }} size={14} color={theme.text} />
            <ThemedText type="smallBold">No payment due now</ThemedText>
          </View>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
            Renews automatically at {price}/month unless cancelled at least 24 hours before the trial ends.{' '}
            <ThemedText type="caption" style={[styles.link, { color: theme.text }]} onPress={() => router.push('/terms')}>
              Terms
            </ThemedText>
            {' · '}
            <ThemedText type="caption" style={[styles.link, { color: theme.text }]} onPress={() => router.push('/privacy')}>
              Privacy
            </ThemedText>
          </ThemedText>
        </View>
      }>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Not now"
        disabled={busy}
        onPress={() => finish(false)}
        style={[styles.close, { backgroundColor: theme.backgroundElement }]}>
        <Icon name={{ ios: 'xmark', android: 'close' }} size={16} color={theme.text} />
      </Pressable>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ThemedText style={styles.title} accessibilityRole="header">
          Start your free week
        </ThemedText>

        <View style={styles.timeline}>
          {steps.map((step, i) => {
            const last = i === steps.length - 1;
            return (
              <View key={step.title} style={styles.step}>
                <View style={styles.rail}>
                  {/* Done steps are solid white; upcoming ones are outlined. */}
                  <View
                    style={[
                      styles.dot,
                      step.done
                        ? { backgroundColor: theme.text }
                        : { backgroundColor: theme.backgroundElement, borderColor: theme.separator },
                    ]}>
                    <Icon name={step.icon} size={16} color={step.done ? theme.background : theme.text} />
                  </View>
                  {!last ? <View style={[styles.line, { backgroundColor: theme.separator }]} /> : null}
                </View>
                <View style={[styles.stepText, !last && styles.stepGap]}>
                  <ThemedText type="headline">{step.title}</ThemedText>
                  <ThemedText themeColor="textSecondary">{step.body}</ThemedText>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </OnboardingPage>
  );
}

const DOT = 36;

const styles = StyleSheet.create({
  close: {
    width: MinTouch,
    height: MinTouch,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
  },
  scroll: { paddingVertical: Spacing.three },
  title: { fontSize: 34, lineHeight: 40, fontWeight: 800, letterSpacing: -0.4, marginBottom: Spacing.five },
  timeline: { paddingHorizontal: Spacing.one },
  step: { flexDirection: 'row', gap: Spacing.three },
  rail: { alignItems: 'center', width: DOT },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { width: 3, flex: 1, borderRadius: 2, marginVertical: Spacing.one },
  stepText: { flex: 1, gap: Spacing.half, paddingTop: Spacing.one },
  stepGap: { paddingBottom: Spacing.four },
  offer: { borderRadius: Radius.card, padding: Spacing.four, gap: Spacing.three },
  noPayment: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.one },
  center: { textAlign: 'center' },
  link: { fontWeight: 600, textDecorationLine: 'underline' },
});
