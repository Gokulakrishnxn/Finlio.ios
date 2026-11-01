import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { GPayLogo } from '@/components/gpay-logo';
import { MemberAvatar } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useAccount } from '@/data/account-store';
import { recordSettlement } from '@/data/split-store';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { givenName, paymentRequest } from '@/lib/invite';
import type { Member, PaymentMethod, SplitGroup } from '@/lib/split';
import { displayPhone, googlePay, smsLink, whatsAppLink } from '@/lib/pay-links';

export type PayRequest = { group: SplitGroup; from: Member; to: Member; amount: number };

type Stage =
  | { name: 'start' }
  /** Back from Google Pay (or a shared request): did the money actually move? */
  | { name: 'confirm'; method?: PaymentMethod }
  | { name: 'done' };

const nameOf = (m: Member) => (m.me ? 'You' : m.name);

/**
 * Settles one payment. When the user owes, it opens Google Pay with the
 * payee's number copied; when they're owed, it sends a request on WhatsApp or SMS.
 * Either way the user then confirms whether it was paid, since Finlio can't
 * see the transfer itself.
 */
export function PaySheet({
  request,
  onClose,
}: {
  request: PayRequest | null;
  onClose: () => void;
}) {
  const key = request ? `${request.group.id}:${request.from.id}:${request.to.id}` : '';
  if (!request) return null;
  return <Sheet key={key} request={request} onClose={onClose} />;
}

function Sheet({ request, onClose }: { request: PayRequest; onClose: () => void }) {
  const theme = useTheme();
  const money = useMoney();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { profile } = useAccount();
  const { group, from, to, amount } = request;
  const iPay = !!from.me;
  const iCollect = !!to.me;

  const [stage, setStage] = useState<Stage>({ name: 'start' });
  const [note, setNote] = useState<string | null>(null);
  const amountText = money.format(amount);
  const phone = to.phone ? displayPhone(to.phone) : null;

  const openGooglePay = async () => {
    setNote(null);
    if (Platform.OS === 'web') {
      setNote('Google Pay opens from Finlio on your phone.');
      return;
    }
    // Google Pay finds people by number, so it's ready to paste.
    if (phone) await Clipboard.setStringAsync(phone);
    const ios = Platform.OS === 'ios';
    try {
      await Linking.openURL(ios ? googlePay.ios : googlePay.android);
      setStage({ name: 'confirm', method: 'gpay' });
    } catch {
      setNote('Google Pay isn’t installed. Opening the store.');
      Linking.openURL(ios ? googlePay.store.ios : googlePay.store.android).catch(() => {});
    }
  };

  const requestText = () =>
    paymentRequest({
      fromName: profile.name,
      toName: from.name,
      billName: group.name,
      amount: amountText,
    });

  const sendRequest = async (channel: 'whatsapp' | 'sms' | 'copy') => {
    const message = requestText();
    try {
      if (channel === 'copy') {
        await Clipboard.setStringAsync(message);
        setNote('Request copied. Paste it into any chat.');
        return;
      }
      await Linking.openURL(
        channel === 'whatsapp'
          ? whatsAppLink(message, from.phone)
          : smsLink(message, from.phone, Platform.OS === 'ios'),
      );
      setStage({ name: 'confirm' });
    } catch {
      setNote(channel === 'whatsapp' ? 'Couldn’t open WhatsApp.' : 'Couldn’t open Messages.');
    }
  };

  const confirmPaid = async (method?: PaymentMethod) => {
    await recordSettlement(group.id, { from: from.id, to: to.id, amount, method });
    setStage({ name: 'done' });
  };

  const question = iPay
    ? `Did you pay ${amountText} to ${givenName(to.name)}?`
    : iCollect
      ? `Did ${givenName(from.name)} pay you ${amountText}?`
      : `Did ${givenName(from.name)} pay ${givenName(to.name)} ${amountText}?`;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={styles.flex}
        />
        <View
          style={[
            styles.sheet,
            sides,
            {
              backgroundColor: theme.backgroundElement,
              paddingBottom: insets.bottom + Spacing.three,
            },
          ]}>
          <View style={[styles.grabber, { backgroundColor: theme.separator }]} />

          {/* Who pays whom, as in a payments app. */}
          <View style={styles.pair}>
            <MemberAvatar member={from} size={48} />
            <Icon
              name={{ ios: 'arrow.right', android: 'arrow_forward' }}
              size={16}
              color={theme.textSecondary}
            />
            <MemberAvatar member={to} size={48} />
          </View>
          <View style={styles.center}>
            <ThemedText type="caption" themeColor="textSecondary">
              {iPay
                ? `You pay ${to.name}`
                : iCollect
                  ? `${from.name} pays you`
                  : `${nameOf(from)} pays ${nameOf(to)}`}{' '}
              · {group.name}
            </ThemedText>
            <ThemedText style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
              {amountText}
            </ThemedText>
          </View>

          {stage.name === 'done' ? (
            <View style={styles.done}>
              <Icon
                name={{ ios: 'checkmark.circle.fill', android: 'check_circle' }}
                size={44}
                color={Brand.positive}
              />
              <ThemedText type="headline">Payment recorded</ThemedText>
              <PrimaryButton label="Done" onPress={onClose} />
            </View>
          ) : stage.name === 'confirm' ? (
            <View style={styles.confirm}>
              <ThemedText type="headline" style={styles.textCenter}>
                {question}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary" style={styles.textCenter}>
                Finlio can’t see your bank, so it only marks this paid when you say so.
              </ThemedText>
              <PrimaryButton
                label={iCollect ? 'Yes, I got it' : 'Yes, paid'}
                onPress={() => confirmPaid(stage.method)}
              />
              <SecondaryButton
                label={iPay ? 'No, not yet' : 'Not yet'}
                onPress={() => setStage({ name: 'start' })}
              />
            </View>
          ) : (
            <>
              {iPay ? (
                <View style={styles.gpay}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Pay with Google Pay`}
                    onPress={openGooglePay}
                    style={({ pressed }) => [styles.gpayButton, pressed && styles.pressed]}>
                    <ThemedText type="headline" style={styles.gpayText}>
                      Pay with
                    </ThemedText>
                    <GPayLogo height={24} />
                  </Pressable>
                  <ThemedText type="caption" themeColor="textSecondary" style={styles.textCenter}>
                    {phone
                      ? `Copies ${givenName(to.name)}’s number, ${phone}. Paste it in Google Pay and pay ${amountText}.`
                      : `Opens Google Pay. Find ${givenName(to.name)} and pay ${amountText}.`}
                  </ThemedText>
                </View>
              ) : iCollect ? (
                <View style={styles.channels}>
                  <Channel
                    label="WhatsApp"
                    color="#25D366"
                    icon={{ ios: 'message.fill', android: 'chat' }}
                    onPress={() => sendRequest('whatsapp')}
                  />
                  <Channel
                    label="SMS"
                    color="#34C759"
                    icon={{ ios: 'bubble.left.fill', android: 'sms' }}
                    onPress={() => sendRequest('sms')}
                  />
                  <Channel
                    label="Copy"
                    color={theme.textSecondary}
                    icon={{ ios: 'doc.on.doc', android: 'content_copy' }}
                    onPress={() => sendRequest('copy')}
                  />
                </View>
              ) : null}

              {note ? (
                <ThemedText
                  type="caption"
                  accessibilityLiveRegion="polite"
                  style={[styles.textCenter, { color: theme.textSecondary }]}>
                  {note}
                </ThemedText>
              ) : null}

              <SecondaryButton
                label={iPay ? 'I paid another way' : iCollect ? 'Mark as received' : 'Mark as paid'}
                onPress={() => setStage({ name: 'confirm', method: 'cash' })}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Channel({
  label,
  color,
  icon,
  onPress,
}: {
  label: string;
  color: string;
  icon: IconName;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Request on ${label}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.channel,
        { backgroundColor: theme.backgroundSelected },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={20} color={color} />
      <ThemedText type="caption">{label}</ThemedText>
    </Pressable>
  );
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: theme.text },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="headline" style={{ color: theme.background }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
      <ThemedText type="smallBold" style={{ color: theme.tint }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    ...sheetColumn,
    gap: Spacing.three,
    paddingTop: Spacing.two,
    borderTopLeftRadius: Radius.card,
    borderTopRightRadius: Radius.card,
    borderCurve: 'continuous',
  },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3 },
  pair: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingTop: Spacing.two,
  },
  center: { alignItems: 'center', gap: Spacing.half },
  textCenter: { textAlign: 'center' },
  amount: { fontSize: 40, lineHeight: 48, fontWeight: 700, fontVariant: ['tabular-nums'] },
  gpay: { gap: Spacing.two },
  // The logo is drawn for white, so the button is white too.
  gpayButton: {
    minHeight: MinTouch + Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.pill,
  },
  gpayText: { color: '#3C4043' },
  channels: { flexDirection: 'row', gap: Spacing.two },
  channel: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.three,
    borderRadius: Radius.section,
    borderCurve: 'continuous',
  },
  confirm: { gap: Spacing.three, paddingTop: Spacing.two },
  done: { alignItems: 'center', gap: Spacing.three, paddingTop: Spacing.two },
  primary: {
    alignSelf: 'stretch',
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondary: { minHeight: MinTouch, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
