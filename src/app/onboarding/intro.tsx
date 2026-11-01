import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { OnboardingPage, PillButton } from '@/components/onboarding';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAccount } from '@/data/account-store';
import { useTheme } from '@/hooks/use-theme';

const points: { icon: IconName; title: string; body: string }[] = [
  {
    icon: { ios: 'chart.pie.fill', android: 'pie_chart' },
    title: 'Track every rupee',
    body: 'Log spending in seconds and see where it goes by category, week and month.',
  },
  {
    icon: { ios: 'tray.and.arrow.down.fill', android: 'move_to_inbox' },
    title: 'Import from SMS and Gmail',
    body: 'Turn bank and UPI alerts into expenses instead of typing them in.',
  },
  {
    icon: { ios: 'lock.fill', android: 'lock' },
    title: 'Private by design',
    body: 'Your expenses stay on this device. Finlio has no servers that see them.',
  },
];

/** Feature intro after sign-in, before the trial offer. */
export default function IntroScreen() {
  const theme = useTheme();
  const { profile, signInMethod } = useAccount();
  // Greet by name only once a real account supplied it.
  const firstName = signInMethod ? profile.name.split(' ')[0] : '';

  return (
    <OnboardingPage
      footer={
        <PillButton
          label="Continue"
          color={theme.text}
          textColor={theme.background}
          onPress={() => router.push('/onboarding/trial')}
        />
      }>
      <View style={styles.content}>
        <ThemedText style={styles.title} accessibilityRole="header">
          {firstName ? `Welcome to Finlio, ${firstName}` : 'Welcome to Finlio'}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          Your money, finally making sense.
        </ThemedText>

        <View style={styles.points}>
          {points.map((point) => (
            <View key={point.title} style={styles.point}>
              <Icon name={point.icon} size={24} color={theme.text} />
              <View style={styles.pointText}>
                <ThemedText type="headline">{point.title}</ThemedText>
                <ThemedText themeColor="textSecondary">{point.body}</ThemedText>
              </View>
            </View>
          ))}
        </View>
      </View>
    </OnboardingPage>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 36, lineHeight: 42, fontWeight: 800, letterSpacing: -0.4 },
  subtitle: { fontSize: 19, lineHeight: 24, marginTop: Spacing.two },
  points: { gap: Spacing.four, marginTop: Spacing.five },
  point: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  pointText: { flex: 1, gap: Spacing.half },
});
