import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { cancelSubscription, startTrial, useAccount } from '@/data/account-store';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { formatDay, formatMoney } from '@/lib/format';
import { PRO_PRICE_INR, TRIAL_DAYS, trialEnd } from '@/lib/subscription';

const close = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

const price = formatMoney(PRO_PRICE_INR, 'INR').replace(/\.00$/, '');
const store = Platform.OS === 'android' ? 'Google Play account' : 'Apple Account';
const MANAGE_URL =
  Platform.OS === 'android'
    ? 'https://play.google.com/store/account/subscriptions'
    : 'https://apps.apple.com/account/subscriptions';

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: { ios: 'tray.and.arrow.down.fill', android: 'download' },
    title: 'Automatic imports',
    body: 'Bank SMS, UPI alerts and Gmail turned into expenses.',
  },
  {
    icon: { ios: 'sparkles', android: 'auto_awesome' },
    title: 'Smart categories',
    body: 'Learns your merchants so every rupee lands in the right place.',
  },
  {
    icon: { ios: 'chart.pie.fill', android: 'analytics' },
    title: 'Deeper analytics',
    body: 'Monthly trends, category breakdowns and spending insights.',
  },
  {
    icon: { ios: 'square.and.arrow.up', android: 'ios_share' },
    title: 'Export anytime',
    body: 'Download your expenses as CSV for taxes or your CA.',
  },
];

export default function SubscriptionScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { ready, status } = useAccount();
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  if (!ready) return null;

  const now = new Date();
  const endsAt = status.kind === 'trial' ? status.endsAt : trialEnd(now.toISOString());
  const subscribed = status.kind === 'trial' || status.kind === 'pro';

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
          style={[styles.closeButton, { backgroundColor: theme.backgroundElement }]}>
          <Icon name={{ ios: 'xmark', android: 'close' }} size={14} color={theme.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.content, sides, { paddingBottom: insets.bottom + Spacing.five }]}>
        <View style={styles.hero}>
          <View style={styles.crown}>
            <Icon name={{ ios: 'crown.fill', android: 'workspace_premium' }} size={34} color={Brand.yellow} />
          </View>
          <ThemedText type="title" style={styles.center} accessibilityRole="header">
            Finlio Pro
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Know where every rupee goes, without typing a thing.
          </ThemedText>
        </View>

        {status.kind === 'trial' || status.kind === 'pro' ? (
          <Section>
            <View style={styles.statusRow}>
              <ThemedText type="headline">
                {status.kind === 'trial' ? 'Free trial active' : 'Pro active'}
              </ThemedText>
              <View style={[styles.activePill, { backgroundColor: Brand.positive }]}>
                <ThemedText type="caption" style={styles.activeText}>
                  {status.kind === 'trial'
                    ? `${status.daysLeft} ${status.daysLeft === 1 ? 'day' : 'days'} left`
                    : 'Active'}
                </ThemedText>
              </View>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {status.kind === 'trial'
                ? `Your trial ends ${formatDay(status.endsAt.toISOString())}. After that, ${price}/month unless you cancel.`
                : `Renews ${formatDay(status.renewsAt.toISOString())} for ${price}/month.`}
            </ThemedText>
          </Section>
        ) : null}

        <Section>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <View style={[styles.featureIcon, { backgroundColor: theme.backgroundSelected }]}>
                <Icon name={f.icon} size={18} color={theme.tint} />
              </View>
              <View style={styles.flex}>
                <ThemedText type="headline">{f.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {f.body}
                </ThemedText>
              </View>
            </View>
          ))}
        </Section>

        {status.kind === 'none' ? (
          <Section title="How your free trial works">
            <TimelineStep
              icon={{ ios: 'lock.open.fill', android: 'lock' }}
              when="Today"
              text="Get every Pro feature, free. No charge today."
            />
            <TimelineStep
              icon={{ ios: 'calendar', android: 'calendar_today' }}
              when={`By ${formatDay(new Date(endsAt.getTime() - 86_400_000).toISOString())}`}
              text="Cancel anytime from Settings and you won’t pay anything."
            />
            <TimelineStep
              icon={{ ios: 'crown.fill', android: 'workspace_premium' }}
              when={formatDay(endsAt.toISOString())}
              text={`Your plan becomes ${price}/month. Cancel anytime.`}
              last
            />
          </Section>
        ) : null}

        {/* Plan summary and the purchase button. */}
        <View style={[styles.plan, { borderColor: theme.tint, backgroundColor: theme.backgroundElement }]}>
          <View style={styles.flex}>
            <ThemedText type="headline">Monthly</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {status.kind === 'none' ? `${TRIAL_DAYS} days free, then` : 'Billed monthly'}
            </ThemedText>
          </View>
          <ThemedText type="section">
            {price}
            <ThemedText type="small" themeColor="textSecondary">
              /month
            </ThemedText>
          </ThemedText>
        </View>

        {subscribed ? (
          <>
            <PrimaryButton
              label="Manage Subscription"
              busy={busy}
              onPress={() => void Linking.openURL(MANAGE_URL)}
            />
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void run(cancelSubscription)}
              style={styles.textButton}>
              <ThemedText type="link" style={{ color: Brand.negative }}>
                {status.kind === 'trial' ? 'Cancel Free Trial' : 'Cancel Subscription'}
              </ThemedText>
            </Pressable>
          </>
        ) : (
          <PrimaryButton
            label={status.kind === 'none' ? 'Start 7-Day Free Trial' : `Subscribe for ${price}/month`}
            busy={busy}
            onPress={() => void run(startTrial)}
          />
        )}

        <Pressable accessibilityRole="button" style={styles.textButton}>
          <ThemedText type="link" style={{ color: theme.tint }}>
            Restore Purchases
          </ThemedText>
        </Pressable>

        {/* Auto-renewal disclosure required by App Store and Play policies. */}
        <ThemedText type="caption" themeColor="textSecondary" style={styles.legal}>
          {status.kind === 'none' ? `Free for ${TRIAL_DAYS} days, then ${price} per month. ` : ''}
          Payment is charged to your {store}. The subscription renews automatically unless
          you cancel at least 24 hours before the end of the current period. Manage or cancel
          anytime in your {store} settings.
        </ThemedText>
        <View style={styles.links}>
          <ThemedText
            type="caption"
            style={{ color: theme.tint }}
            accessibilityRole="link"
            onPress={() => router.push('/terms')}>
            Terms of Use
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            ·
          </ThemedText>
          <ThemedText
            type="caption"
            style={{ color: theme.tint }}
            accessibilityRole="link"
            onPress={() => router.push('/privacy')}>
            Privacy Policy
          </ThemedText>
        </View>
      </ScrollView>
    </View>
  );
}

function TimelineStep({
  icon,
  when,
  text,
  last = false,
}: {
  icon: IconName;
  when: string;
  text: string;
  last?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.step}>
      <View style={styles.stepRail}>
        <View style={[styles.stepDot, { backgroundColor: Brand.purple }]}>
          <Icon name={icon} size={14} color="#FFFFFF" />
        </View>
        {last ? null : <View style={[styles.stepLine, { backgroundColor: theme.separator }]} />}
      </View>
      <View style={[styles.flex, !last && styles.stepBody]}>
        <ThemedText type="headline">{when}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {text}
        </ThemedText>
      </View>
    </View>
  );
}

function PrimaryButton({ label, busy, onPress }: { label: string; busy: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: theme.tint },
        (pressed || busy) && styles.pressed,
      ]}>
      <ThemedText type="headline" style={styles.onTint}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
  onTint: { color: '#FFFFFF' },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    ...sheetColumn,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    margin: (MinTouch - 32) / 2,
  },
  content: { ...sheetColumn, gap: Spacing.three },
  hero: { alignItems: 'center', gap: Spacing.two, paddingBottom: Spacing.two },
  crown: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: Brand.purple,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  activePill: { paddingHorizontal: Spacing.two + Spacing.half, paddingVertical: Spacing.half, borderRadius: Radius.pill },
  activeText: { color: '#FFFFFF', fontWeight: 600 },
  feature: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  step: { flexDirection: 'row', gap: Spacing.three },
  stepRail: { alignItems: 'center', width: 28 },
  stepDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepLine: { width: 2, flex: 1, marginVertical: Spacing.one },
  stepBody: { paddingBottom: Spacing.three },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.section,
    borderWidth: 2,
  },
  primary: {
    minHeight: MinTouch + Spacing.three,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButton: { minHeight: MinTouch, alignItems: 'center', justifyContent: 'center' },
  legal: { textAlign: 'center', paddingHorizontal: Spacing.two },
  links: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
});
