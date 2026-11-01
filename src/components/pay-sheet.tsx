import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { MemberAvatar } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import { updateProfile, useAccount } from '@/data/account-store';
import { recordSettlement, setMemberUpi } from '@/data/split-store';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { givenName, paymentRequest } from '@/lib/invite';
import type { Member, PaymentMethod, SplitGroup } from '@/lib/split';
import { isUpiId, smsLink, upiApps, upiLink, whatsAppLink, type UpiApp } from '@/lib/upi';

export type PayRequest = { group: SplitGroup; from: Member; to: Member; amount: number };

type Stage =
  | { name: 'start' }
  /** Back from a UPI app (or a shared request): did the money actually move? */
  | { name: 'confirm'; method: PaymentMethod }
  | { name: 'done' };

const nameOf = (m: Member) => (m.me ? 'You' : m.name);
const methodLabel = (method: PaymentMethod) =>
  method === 'cash' ? 'Cash' : (upiApps.find((a) => a.id === method)?.label ?? 'UPI');

/**
 * Settles one payment. When the user owes, it opens their UPI app with the
 * amount filled in; when they're owed, it sends a request on WhatsApp or SMS.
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

  // The UPI ID that receives the money: theirs when I pay, mine when I collect.
  const [upi, setUpi] = useState((iPay ? to.upi : iCollect ? profile.upi : '') ?? '');
  const [stage, setStage] = useState<Stage>({ name: 'start' });
  const [note, setNote] = useState<string | null>(null);
  const validUpi = isUpiId(upi);
  const amountText = money.format(amount);

  const payment = (receiver: Member) => ({
    to: upi,
    name: receiver.me ? profile.name : receiver.name,
    amount,
    note: group.name,
  });

  const rememberUpi = async () => {
    if (!validUpi) return;
    if (iPay && upi.trim() !== to.upi) await setMemberUpi(group.id, to.id, upi);
    if (iCollect && upi.trim() !== profile.upi) await updateProfile({ upi: upi.trim() });
  };

  const openApp = async (app: UpiApp) => {
    if (!validUpi) {
      setNote(`Add ${givenName(to.name)}’s UPI ID first.`);
      return;
    }
    setNote(null);
    await rememberUpi();
    try {
      await Linking.openURL(upiLink(payment(to), app));
      setStage({ name: 'confirm', method: app });
    } catch {
      setNote(
        Platform.OS === 'web'
          ? 'UPI apps open from Finlio on your phone.'
          : `Couldn’t open ${methodLabel(app)}. Is it installed?`,
      );
    }
  };

  const requestText = () =>
    paymentRequest({
      fromName: profile.name,
      toName: from.name,
      billName: group.name,
      amount: amountText,
      upiId: validUpi ? upi.trim() : undefined,
      upiLink: validUpi ? upiLink(payment(to)) : undefined,
    });

  const sendRequest = async (channel: 'whatsapp' | 'sms' | 'copy') => {
    await rememberUpi();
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
      setStage({ name: 'confirm', method: 'upi' });
    } catch {
      setNote(channel === 'whatsapp' ? 'Couldn’t open WhatsApp.' : 'Couldn’t open Messages.');
    }
  };

  const confirmPaid = async (method: PaymentMethod) => {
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
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
              {iPay || iCollect ? (
                <View style={styles.field}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {iPay ? `${givenName(to.name)}’s UPI ID` : 'Your UPI ID'}
                  </ThemedText>
                  <TextInput
                    value={upi}
                    onChangeText={(t) => setUpi(t.replace(/\s/g, ''))}
                    placeholder="name@okaxis"
                    placeholderTextColor={theme.textSecondary}
                    accessibilityLabel={iPay ? `${to.name}’s UPI ID` : 'Your UPI ID'}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    style={[
                      styles.input,
                      {
                        color: theme.text,
                        backgroundColor: theme.backgroundSelected,
                        borderColor: upi && !validUpi ? Brand.negative : 'transparent',
                      },
                    ]}
                  />
                  {iCollect && !validUpi ? (
                    <ThemedText type="caption" themeColor="textSecondary">
                      Optional. Added to the request so they can pay you in one tap.
                    </ThemedText>
                  ) : null}
                </View>
              ) : null}

              {iPay ? (
                <View style={styles.apps}>
                  {upiApps.map((app) => (
                    <Pressable
                      key={app.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Pay with ${app.label}`}
                      onPress={() => openApp(app.id)}
                      style={({ pressed }) => [
                        styles.app,
                        { backgroundColor: theme.backgroundSelected },
                        pressed && styles.pressed,
                      ]}>
                      <View style={[styles.appBadge, { backgroundColor: app.color }]}>
                        <ThemedText style={styles.appInitial}>
                          {app.id === 'upi' ? '₹' : app.label[0]}
                        </ThemedText>
                      </View>
                      <ThemedText type="caption" numberOfLines={1} style={styles.textCenter}>
                        {app.label}
                      </ThemedText>
                    </Pressable>
                  ))}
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
      </KeyboardAvoidingView>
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
  field: { gap: Spacing.one },
  input: {
    minHeight: MinTouch + Spacing.one,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
    outlineWidth: 0,
  },
  apps: { flexDirection: 'row', gap: Spacing.two },
  app: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.section,
    borderCurve: 'continuous',
  },
  appBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appInitial: { color: '#FFFFFF', fontSize: 18, lineHeight: 22, fontWeight: 700 },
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
