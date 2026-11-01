import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Spacing } from '@/constants/theme';
import { useGmail } from '@/data/gmail-store';
import { useTheme } from '@/hooks/use-theme';
import { CURRENCY } from '@/lib/format';

function Row({
  icon,
  color,
  label,
  value,
  toggle,
  onPress,
}: {
  icon: IconName;
  color: string;
  label: string;
  value?: string;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  onPress?: () => void;
}) {
  const theme = useTheme();
  const content = (
    <>
      <View style={[styles.badge, { backgroundColor: color }]}>
        <Icon name={icon} size={16} color="#FFFFFF" />
      </View>
      <ThemedText style={styles.flex}>{label}</ThemedText>
      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onChange}
          trackColor={{ true: Brand.positive }}
          accessibilityLabel={label}
        />
      ) : (
        <>
          {value ? <ThemedText themeColor="textSecondary">{value}</ThemedText> : null}
          <Icon
            name={{ ios: 'chevron.right', android: 'chevron_right' }}
            size={14}
            color={theme.textSecondary}
          />
        </>
      )}
    </>
  );

  if (toggle) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {content}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const [faceId, setFaceId] = useState(true);
  const [alerts, setAlerts] = useState(true);
  const gmail = useGmail();

  return (
    <Screen title="Settings">
      <Section title="Account">
        <Row icon={{ ios: 'person.fill', android: 'person' }} color="#9B3FE3" label="Profile" />
        <Row icon={{ ios: 'creditcard.fill', android: 'credit_card' }} color="#3E8BF5" label="Cards" />
      </Section>

      <Section title="Preferences">
        <Row icon={{ ios: 'dollarsign', android: 'payments' }} color="#1FA35B" label="Currency" value={CURRENCY} />
        <Row
          icon={{ ios: 'bell.fill', android: 'notifications' }}
          color="#E5484D"
          label="Spending alerts"
          toggle={{ value: alerts, onChange: setAlerts }}
        />
        <Row
          icon={{ ios: 'faceid', android: 'fingerprint' }}
          color="#14B8A6"
          label="Lock with Face ID"
          toggle={{ value: faceId, onChange: setFaceId }}
        />
      </Section>

      <Section title="Data">
        <Row
          icon={{ ios: 'tray.and.arrow.down.fill', android: 'download' }}
          color="#9B3FE3"
          label="Import bank messages"
          value="SMS, UPI, email"
          onPress={() => router.push('/import')}
        />
        <Row
          icon={{ ios: 'envelope.fill', android: 'mail' }}
          color="#E5484D"
          label="Gmail"
          value={gmail.email ? 'Connected' : 'Not connected'}
          onPress={() => router.push('/import')}
        />
        <Row icon={{ ios: 'square.and.arrow.up', android: 'ios_share' }} color="#F2A93B" label="Export data" />
        <Row icon={{ ios: 'hand.raised.fill', android: 'privacy_tip' }} color="#6B6F76" label="Privacy" />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouch,
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
