import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { givenName, type InviteDraft } from '@/lib/invite';
import { shareInvite } from '@/lib/share-invite';

/** The invite as a note, so the wording is visible before it’s sent. */
export function InviteNote({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: theme.backgroundSelected }]}>
      <ThemedText selectable style={styles.noteText}>
        {message}
      </ThemedText>
    </View>
  );
}

function recipientSummary(people: InviteDraft['recipients']): string {
  if (people.length === 1) return [people[0].name, people[0].phone].filter(Boolean).join(' · ');
  const names = people.map((person) => givenName(person.name) || person.name);
  if (names.length <= 4) return names.join(', ');
  return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
}

/** Preview of the invite, then the system share sheet. */
export function InviteSheet({
  draft,
  onClose,
  onShared,
}: {
  draft: InviteDraft | null;
  onClose: () => void;
  onShared: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { height } = useWindowDimensions();
  const [note, setNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const draftKey = draft ? `${draft.heading}\0${draft.message}` : '';
  const [seenKey, setSeenKey] = useState(draftKey);
  if (draftKey !== seenKey) {
    setSeenKey(draftKey);
    setNote(null);
    setSending(false);
  }

  if (!draft) return null;

  const detail = recipientSummary(draft.recipients);
  const showDetail = draft.recipients.length > 1 || Boolean(draft.recipients[0]?.phone);
  const copied = note === 'Copied. Paste it into a chat.';
  const canNativeShare =
    Platform.OS !== 'web' ||
    (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

  const send = async () => {
    setSending(true);
    setNote(null);
    const result = await shareInvite(draft.message, draft.title);
    setSending(false);
    if (result === 'dismissed') return;
    if (result === 'failed') {
      setNote('Couldn’t share the invite.');
      return;
    }
    onShared();
    if (result === 'copied') setNote('Copied. Paste it into a chat.');
    else onClose();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close invite"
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
              maxHeight: height * 0.85,
            },
          ]}>
          <View style={styles.header}>
            <View style={styles.flex}>
              <ThemedText type="headline" accessibilityRole="header">
                {draft.heading}
              </ThemedText>
              {showDetail ? (
                <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2}>
                  {detail}
                </ThemedText>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              hitSlop={8}
              style={styles.close}>
              <Icon name={{ ios: 'xmark', android: 'close' }} size={16} color={theme.text} />
            </Pressable>
          </View>
          <ThemedText type="caption" themeColor="textSecondary">
            This is the note they’ll get. Nothing is sent until you share it.
          </ThemedText>
          <ScrollView bounces={false} style={styles.flexShrink}>
            <InviteNote message={draft.message} />
          </ScrollView>
          {note ? (
            <ThemedText type="caption" accessibilityLiveRegion="polite" themeColor="textSecondary">
              {note}
            </ThemedText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={sending}
            onPress={() => void (copied ? onClose() : send())}
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: theme.text },
              sending && styles.disabled,
              pressed && styles.pressed,
            ]}>
            <ThemedText type="headline" style={{ color: theme.background }}>
              {sending ? 'Sharing…' : copied ? 'Done' : canNativeShare ? 'Share invite' : 'Copy invite'}
            </ThemedText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexGrow: 0, flexShrink: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    ...sheetColumn,
    gap: Spacing.three,
    borderTopLeftRadius: Radius.card,
    borderTopRightRadius: Radius.card,
    paddingTop: Spacing.four,
    borderCurve: 'continuous',
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  close: { minWidth: MinTouch, minHeight: MinTouch, alignItems: 'flex-end', justifyContent: 'center' },
  note: {
    borderRadius: Radius.section,
    padding: Spacing.three,
    borderCurve: 'continuous',
  },
  noteText: { lineHeight: 24 },
  primary: {
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.75 },
});
