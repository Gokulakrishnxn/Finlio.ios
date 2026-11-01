import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { Avatar, pickProfilePhoto } from '@/components/avatar';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { SettingsGroup, SettingsRow } from '@/components/settings-list';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { setPreference, useAccount } from '@/data/account-store';
import { useAuth } from '@/data/auth-store';
import { currencyInfo } from '@/data/currencies';
import { useGmail } from '@/data/gmail-store';
import { useCategories } from '@/data/category-store';
import { useExpenses } from '@/data/expenses-store';
import { useTheme } from '@/hooks/use-theme';
import { expensesCsv, exportFileName } from '@/lib/export';
import { cloudConfigured } from '@/lib/supabase';
import { formatDay, formatMoney } from '@/lib/format';
import { PRO_PRICE_INR, TRIAL_DAYS, type SubscriptionStatus } from '@/lib/subscription';

// Biometrics are a phone feature; the web has nothing to lock with.
const lockLabel = Platform.select({
  ios: 'Lock with Face ID',
  android: 'Lock with fingerprint',
  default: null,
});

/** Saves the CSV as a download on the web, or opens the share sheet on a phone. */
async function shareCsv(csv: string) {
  const name = exportFileName();
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }
  if (Platform.OS === 'ios') {
    // iOS shares a real file, so it can be saved to Files or opened in Numbers.
    const file = new File(Paths.cache, name);
    file.write(csv);
    await Share.share({ url: file.uri, title: name });
    return;
  }
  await Share.share({ title: name, message: csv });
}

export default function SettingsScreen() {
  const gmail = useGmail();
  const { currency, preferences } = useAccount();
  const currencyFlag = currencyInfo(currency)?.flag;
  const categories = useCategories();
  const expenses = useExpenses();
  const auth = useAuth();
  const exportData = () =>
    shareCsv(expensesCsv(expenses.items, (id) => categories.meta(id).label)).catch(() => {});

  return (
    <Screen title="Settings">
      <ProfileCard />
      <ProCard />

      <SettingsGroup title="Account">
        <SettingsRow
          icon={{ ios: 'icloud.fill', android: 'cloud' }}
          color={Brand.purple}
          label="Cloud sync"
          value={!cloudConfigured ? 'Coming soon' : (auth.email ?? 'Off')}
          onPress={cloudConfigured ? () => router.push('/account') : undefined}
        />
      </SettingsGroup>

      <SettingsGroup title="Money">
        <SettingsRow
          icon={{ ios: 'banknote.fill', android: 'payments' }}
          color="#1FA35B"
          label="Currency"
          value={currencyFlag ? `${currencyFlag}  ${currency}` : currency}
          onPress={() => router.push('/currency')}
        />
        <SettingsRow
          icon={{ ios: 'square.grid.2x2.fill', android: 'category' }}
          color="#F2A93B"
          label="Categories"
          value={String(categories.list.length)}
          onPress={() => router.push('/categories')}
        />
        <SettingsRow
          icon={{ ios: 'creditcard.fill', android: 'credit_card' }}
          color="#3E8BF5"
          label="Cards"
          value="Coming soon"
        />
      </SettingsGroup>

      <SettingsGroup
        title="Import"
        footer="Messages and emails are read on this device. Finlio never uploads them.">
        <SettingsRow
          icon={{ ios: 'message.fill', android: 'sms' }}
          color="#34C759"
          label="Bank messages"
          value="SMS & UPI"
          onPress={() => router.push('/import')}
        />
        <SettingsRow
          icon={{ ios: 'envelope.fill', android: 'mail' }}
          color="#E5484D"
          label="Gmail"
          value={gmail.email ?? 'Not connected'}
          onPress={() => router.push('/import')}
        />
      </SettingsGroup>

      <SettingsGroup title="Security & Notifications">
        {lockLabel ? (
          <SettingsRow
            icon={{ ios: 'faceid', android: 'fingerprint' }}
            color="#14B8A6"
            label={lockLabel}
            toggle={{ value: preferences.appLock, onChange: (v) => setPreference('appLock', v) }}
          />
        ) : null}
        <SettingsRow
          icon={{ ios: 'bell.fill', android: 'notifications' }}
          color="#E5484D"
          label="Spending alerts"
          toggle={{
            value: preferences.spendingAlerts,
            onChange: (v) => setPreference('spendingAlerts', v),
          }}
        />
        <SettingsRow
          icon={{ ios: 'flame.fill', android: 'local_fire_department' }}
          color={Brand.flame}
          label="Streak reminder"
          toggle={{
            value: preferences.streakReminder,
            onChange: (v) => setPreference('streakReminder', v),
          }}
        />
      </SettingsGroup>

      <SettingsGroup title="Data & Privacy">
        <SettingsRow
          icon={{ ios: 'square.and.arrow.up', android: 'ios_share' }}
          color="#5E5CE6"
          label="Export expenses"
          value={expenses.ready ? `${expenses.items.length} as CSV` : 'CSV'}
          onPress={expenses.items.length ? exportData : undefined}
        />
        <SettingsRow
          icon={{ ios: 'hand.raised.fill', android: 'privacy_tip' }}
          color="#6B6F76"
          label="Privacy"
          value="On-device"
          onPress={() => router.push('/privacy')}
        />
      </SettingsGroup>

      <SettingsGroup title="Support">
        <SettingsRow
          icon={{ ios: 'doc.text.fill', android: 'description' }}
          color="#8E8E93"
          label="Terms of Use"
          onPress={() => router.push('/terms')}
        />
        <SettingsRow
          icon={{ ios: 'lock.shield.fill', android: 'policy' }}
          color="#8E8E93"
          label="Privacy Policy"
          onPress={() => router.push('/privacy')}
        />
      </SettingsGroup>

      <ThemedText type="caption" themeColor="textSecondary" style={styles.version}>
        Finlio {Constants.expoConfig?.version ?? ''}
      </ThemedText>
    </Screen>
  );
}

function planLabel(status: SubscriptionStatus): string {
  switch (status.kind) {
    case 'trial':
      return `Pro Trial · ${status.daysLeft} ${status.daysLeft === 1 ? 'day' : 'days'} left`;
    case 'pro':
      return 'Finlio Pro';
    case 'expired':
      return 'Trial ended';
    default:
      return 'Free plan';
  }
}

function ProfileCard() {
  const theme = useTheme();
  const { profile, status } = useAccount();
  const isPro = status.kind === 'pro' || status.kind === 'trial';

  return (
    <View style={[styles.profile, { backgroundColor: theme.backgroundElement }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={profile.photoUri ? 'Change profile photo' : 'Add profile photo'}
        onPress={() => void pickProfilePhoto()}
        hitSlop={8}>
        <Avatar name={profile.name} uri={profile.photoUri} size={64} editable />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${profile.name}, ${planLabel(status)}. Edit profile`}
        onPress={() => router.push('/profile')}
        style={({ pressed }) => [styles.profileText, pressed && styles.pressed]}>
        <View style={styles.flex}>
          <ThemedText type="section" numberOfLines={1}>
            {profile.name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {profile.email ?? 'Add your email'}
          </ThemedText>
          <View
            style={[
              styles.planPill,
              { backgroundColor: isPro ? Brand.purple : theme.backgroundSelected },
            ]}>
            {isPro ? (
              <Icon
                name={{ ios: 'crown.fill', android: 'workspace_premium' }}
                size={11}
                color={Brand.yellow}
              />
            ) : null}
            <ThemedText
              type="caption"
              style={[styles.planText, { color: isPro ? '#FFFFFF' : theme.text }]}>
              {planLabel(status)}
            </ThemedText>
          </View>
        </View>
        <Icon
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={13}
          color={theme.textSecondary}
        />
      </Pressable>
    </View>
  );
}

const price = formatMoney(PRO_PRICE_INR, 'INR').replace(/\.00$/, '');

/** The Finlio Pro banner; its wording follows the subscription state. */
function ProCard() {
  const { status } = useAccount();

  const copy = {
    none: {
      eyebrow: 'FINLIO PRO',
      title: `Try Pro free for ${TRIAL_DAYS} days`,
      body: `Then ${price}/month. Cancel anytime.`,
      cta: 'Start Free Trial',
    },
    trial: {
      eyebrow: 'PRO TRIAL',
      title:
        status.kind === 'trial'
          ? `${status.daysLeft} ${status.daysLeft === 1 ? 'day' : 'days'} left`
          : '',
      body:
        status.kind === 'trial'
          ? `${price}/month from ${formatDay(status.endsAt.toISOString())}. Cancel at least a day before and you won’t be charged.`
          : '',
      cta: 'Manage',
    },
    pro: {
      eyebrow: 'FINLIO PRO',
      title: 'You’re on Pro',
      body:
        status.kind === 'pro'
          ? `Renews ${formatDay(status.renewsAt.toISOString())} · ${price}/month`
          : '',
      cta: 'Manage',
    },
    expired: {
      eyebrow: 'FINLIO PRO',
      title: 'Your free trial has ended',
      body: `Subscribe for ${price}/month to keep automatic imports and insights.`,
      cta: 'Subscribe',
    },
  }[status.kind];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${copy.title}. ${copy.body}`}
      accessibilityHint={copy.cta}
      onPress={() => router.push('/subscription')}
      style={({ pressed }) => [styles.pro, pressed && styles.pressed]}>
      {/* Decorative rings, echoing the stacked cards on Home. */}
      <View style={[styles.ring, styles.ringLarge]} />
      <View style={[styles.ring, styles.ringSmall]} />

      <View style={styles.proHeader}>
        <Icon
          name={{ ios: 'crown.fill', android: 'workspace_premium' }}
          size={16}
          color={Brand.yellow}
        />
        <ThemedText type="caption" style={styles.eyebrow}>
          {copy.eyebrow}
        </ThemedText>
      </View>
      <ThemedText type="section" style={styles.onPurple}>
        {copy.title}
      </ThemedText>
      <ThemedText type="small" style={styles.proBody}>
        {copy.body}
      </ThemedText>

      {status.kind === 'trial' ? (
        <View style={styles.track} accessible={false}>
          <View style={[styles.fillBar, { width: `${Math.max(6, status.progress * 100)}%` }]} />
        </View>
      ) : null}

      <View style={styles.cta}>
        <ThemedText type="smallBold" style={styles.ctaText}>
          {copy.cta}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.section,
  },
  profileText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  planPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.two + Spacing.half,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  planText: { fontWeight: 600 },
  pro: {
    backgroundColor: Brand.purple,
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.one,
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  ringLarge: { width: 220, height: 220, right: -70, top: -90, borderWidth: 28 },
  ringSmall: { width: 110, height: 110, right: 40, bottom: -60, borderWidth: 16 },
  proHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.one,
  },
  eyebrow: { color: Brand.yellow, fontWeight: 700, letterSpacing: 1 },
  onPurple: { color: '#FFFFFF' },
  proBody: { color: 'rgba(255,255,255,0.85)', maxWidth: 300 },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginTop: Spacing.three,
    overflow: 'hidden',
  },
  fillBar: { height: '100%', borderRadius: 3, backgroundColor: Brand.yellow },
  cta: {
    alignSelf: 'flex-start',
    minHeight: MinTouch,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    marginTop: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: Brand.yellow,
  },
  ctaText: { color: '#0B0B0F' },
  version: { textAlign: 'center', paddingTop: Spacing.two },
});
