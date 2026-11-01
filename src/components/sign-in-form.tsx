// Sign-in by emailed link, shared by Cloud sync and the join-a-bill screen.
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { sendSignInLink } from '@/data/auth-store';
import { useTheme } from '@/hooks/use-theme';

const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/** Email field, then a "check your email" card. `returnPath` is where the link opens. */
export function SignInForm({ linkError, returnPath }: { linkError?: string; returnPath?: string }) {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!looksLikeEmail(email) || busy) return;
    setBusy(true);
    setError(null);
    const failed = await sendSignInLink(email, returnPath);
    setBusy(false);
    if (failed) setError(failed);
    else setSentTo(email.trim());
  };

  const shown = error ?? linkError;

  return (
    <View style={styles.form}>
      {sentTo ? (
        <View style={[styles.sent, { backgroundColor: theme.backgroundElement }]}>
          <Icon
            name={{ ios: 'envelope.fill', android: 'mail' }}
            size={24}
            color={theme.textSecondary}
          />
          <ThemedText type="headline" style={styles.center}>
            Check your email
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            We sent a sign-in link to {sentTo}. Open it on this device and Finlio signs you in. It
            can take a minute to arrive, so check spam too.
          </ThemedText>
          <View style={styles.links}>
            <TextButton label="Send again" onPress={send} />
            <TextButton label="Use another email" onPress={() => setSentTo(null)} />
          </View>
        </View>
      ) : (
        <>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Email"
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={send}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          <PrimaryButton
            label="Email me a sign-in link"
            busy={busy}
            disabled={!looksLikeEmail(email)}
            onPress={send}
          />
          <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
            No password. New here? The link creates your account.
          </ThemedText>
        </>
      )}
      {shown ? (
        <ThemedText
          type="small"
          accessibilityLiveRegion="polite"
          style={[styles.center, { color: Brand.negative }]}>
          {shown}
        </ThemedText>
      ) : null}
    </View>
  );
}

export function PrimaryButton({
  label,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: theme.text, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
      ]}>
      {busy ? (
        <ActivityIndicator color={theme.background} />
      ) : (
        <ThemedText type="headline" style={{ color: theme.background }}>
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

export function TextButton({
  label,
  color,
  onPress,
}: {
  label: string;
  color?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}>
      <ThemedText type="smallBold" style={{ color: color ?? theme.tint }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  form: { gap: Spacing.three },
  input: {
    minHeight: MinTouch + Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.section,
    fontSize: 17,
    outlineWidth: 0,
  },
  sent: {
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Radius.section,
  },
  links: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.four },
  primary: {
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButton: { minHeight: MinTouch, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
