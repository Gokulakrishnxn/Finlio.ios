import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddFromContacts, ContactPicker } from '@/components/contact-picker';
import { Icon } from '@/components/icon';
import { InviteNote, InviteSheet } from '@/components/invite-sheet';
import { MemberAvatar } from '@/components/split';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useAccount } from '@/data/account-store';
import { createGroup } from '@/data/split-store';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { draftInvite } from '@/lib/invite';
import { shareInvite } from '@/lib/share-invite';
import {
  cleanName,
  groupKinds,
  memberColors,
  uniquePeople,
  type GroupKind,
  type Member,
  type SplitPerson,
} from '@/lib/split';

const close = () => (router.canGoBack() ? router.back() : router.replace('/split'));
const STEPS = 2;

/** Two steps: name the bill and add people, then pick what it's for and invite them. */
export default function NewSplitScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { profile } = useAccount();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [friend, setFriend] = useState('');
  const [friends, setFriends] = useState<SplitPerson[]>([]);
  const [kind, setKind] = useState<GroupKind>('trip');
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [invite, setInvite] = useState<SplitPerson[] | null>(null);

  const meName = cleanName(profile.name) || 'You';
  const people: Member[] = [
    { id: 'me', name: meName, color: memberColors[0], me: true },
    ...friends.map((person, i) => ({
      id: person.name,
      name: person.name,
      phone: person.phone,
      invitedAt: person.invitedAt,
      color: memberColors[(i + 1) % memberColors.length],
    })),
  ];
  const canNativeShare =
    Platform.OS !== 'web' ||
    (typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  const groupNote = draftInvite({
    fromName: profile.name,
    billName: name,
    friendCount: friends.length,
    recipients: friends,
  });

  const addPeople = (incoming: SplitPerson[]) => {
    setFriends((current) => [
      ...current,
      ...uniquePeople([profile.name, 'You', ...current.map((person) => person.name)], incoming),
    ]);
  };

  const addFriend = () => {
    addPeople([{ name: friend }]);
    setFriend('');
  };

  const markInvited = (targets: SplitPerson[]) => {
    const names = new Set(targets.map((person) => person.name.toLowerCase()));
    const now = new Date().toISOString();
    setFriends((current) =>
      current.map((person) =>
        names.has(person.name.toLowerCase()) ? { ...person, invitedAt: now } : person,
      ),
    );
  };

  const shareGroup = async () => {
    setSharing(true);
    setShareNote(null);
    try {
      const result = await shareInvite(groupNote.message, groupNote.title);
      if (result === 'dismissed') return;
      if (result === 'failed') {
        setShareNote('Couldn’t share the invite.');
        return;
      }
      markInvited(friends);
      if (result === 'copied') setShareNote('Copied. Paste it into a chat.');
    } finally {
      setSharing(false);
    }
  };

  const canContinue = name.trim().length > 0 && friends.length > 0;

  const create = async () => {
    setSaving(true);
    try {
      const id = await createGroup({
        name,
        kind,
        myName: meName,
        friends,
      });
      router.replace({ pathname: '/split/[id]', params: { id } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View
        style={[
          styles.toolbar,
          sides,
          { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={step === 1 ? 'Close' : 'Back'}
          onPress={() => (step === 1 ? close() : setStep(1))}
          style={styles.toolbarButton}>
          <Icon
            name={
              step === 1
                ? { ios: 'xmark', android: 'close' }
                : { ios: 'chevron.left', android: 'arrow_back' }
            }
            size={18}
            color={theme.text}
          />
        </Pressable>
        <ThemedText type="headline" accessibilityRole="header" numberOfLines={1} style={styles.toolbarTitle}>
          Create new split bill
        </ThemedText>
        <ThemedText
          type="smallBold"
          style={[styles.toolbarButton, styles.step]}
          accessibilityLabel={`Step ${step} of ${STEPS}`}>
          {step}
          <ThemedText type="smallBold" themeColor="textSecondary">
            /{STEPS}
          </ThemedText>
        </ThemedText>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          sides,
          { paddingBottom: insets.bottom + Spacing.six + MinTouch },
        ]}>
        {step === 1 ? (
          <>
            <ThemedText type="headline">Bill name</ThemedText>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Goa Trip 2026"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Bill name"
              autoFocus
              returnKeyType="next"
              style={[styles.input, { color: theme.text, borderColor: theme.separator }]}
            />

            <View style={[styles.peopleBox, { borderColor: theme.separator }]}>
              <View style={styles.peopleRow}>
                {people.map((m, i) => (
                  <View
                    key={m.id}
                    style={[
                      styles.ring,
                      { marginLeft: i ? -10 : 0, borderColor: theme.background },
                    ]}>
                    <MemberAvatar member={m} size={44} />
                  </View>
                ))}
              </View>
              <ThemedText type="caption" themeColor="textSecondary">
                {friends.length
                  ? `You and ${friends.length} ${friends.length === 1 ? 'friend' : 'friends'}`
                  : 'Add the people you’re splitting with'}
              </ThemedText>
            </View>

            <ThemedText type="headline">People</ThemedText>
            <View style={styles.addRow}>
              <TextInput
                value={friend}
                onChangeText={setFriend}
                onSubmitEditing={addFriend}
                placeholder="Friend’s name"
                placeholderTextColor={theme.textSecondary}
                accessibilityLabel="Friend’s name"
                autoCapitalize="words"
                returnKeyType="done"
                submitBehavior="submit"
                style={[
                  styles.input,
                  styles.flex,
                  { color: theme.text, borderColor: theme.separator },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add person"
                disabled={!friend.trim()}
                onPress={addFriend}
                style={[
                  styles.addButton,
                  { backgroundColor: theme.text },
                  !friend.trim() && styles.disabled,
                ]}>
                <Icon name={{ ios: 'plus', android: 'add' }} size={18} color={theme.background} />
              </Pressable>
            </View>
            <AddFromContacts onPress={() => setPicking(true)} />

            {people.map((m) => (
              <View key={m.id} style={styles.person}>
                <MemberAvatar member={m} size={40} />
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1}>{m.me ? 'You' : m.name}</ThemedText>
                  {!m.me && m.phone ? (
                    <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                      {m.phone}
                    </ThemedText>
                  ) : null}
                </View>
                {m.me ? (
                  <ThemedText type="caption" themeColor="textSecondary">
                    Always included
                  </ThemedText>
                ) : (
                  <View style={styles.personActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={m.invitedAt ? `Invite ${m.name} again` : `Invite ${m.name}`}
                      onPress={() => {
                        const person = friends.find((f) => f.name === m.name);
                        if (person) setInvite([person]);
                      }}
                      hitSlop={8}
                      style={styles.inviteHit}>
                      <ThemedText
                        type="smallBold"
                        style={{ color: m.invitedAt ? theme.textSecondary : theme.tint }}>
                        {m.invitedAt ? 'Invited' : 'Invite'}
                      </ThemedText>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${m.name}`}
                      onPress={() => setFriends(friends.filter((f) => f.name !== m.name))}
                      hitSlop={12}
                      style={styles.remove}>
                      <Icon
                        name={{ ios: 'xmark.circle.fill', android: 'cancel' }}
                        size={20}
                        color={theme.textSecondary}
                      />
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
          </>
        ) : (
          <>
            <View style={styles.preview}>
              <View style={[styles.namePill, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="caption">{name.trim()}</ThemedText>
              </View>
              <View style={[styles.circle, { borderColor: theme.separator }]}>
                <View style={styles.cluster}>
                  {people.slice(0, 6).map((m) => (
                    <View key={m.id} style={styles.clusterItem}>
                      <MemberAvatar member={m} size={52} />
                    </View>
                  ))}
                </View>
              </View>
            </View>

            <ThemedText type="headline">What’s it for?</ThemedText>
            <View style={styles.kinds}>
              {(Object.keys(groupKinds) as GroupKind[]).map((k) => {
                const selected = k === kind;
                return (
                  <Pressable
                    key={k}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setKind(k)}
                    style={[
                      styles.kindChip,
                      {
                        backgroundColor: selected ? theme.text : theme.backgroundElement,
                      },
                    ]}>
                    <ThemedText style={styles.kindEmoji}>{groupKinds[k].emoji}</ThemedText>
                    <ThemedText
                      type="smallBold"
                      style={{ color: selected ? theme.background : theme.text }}>
                      {groupKinds[k].label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.inviteBlock}>
              <ThemedText type="headline">Invite</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                This is the note they’ll get. Nothing is sent until you share it.
              </ThemedText>
              <InviteNote message={groupNote.message} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Share invite"
                disabled={sharing}
                onPress={() => void shareGroup()}
                style={({ pressed }) => [
                  styles.share,
                  { borderColor: theme.text },
                  sharing && styles.disabled,
                  pressed && styles.pressed,
                ]}>
                <ThemedText type="smallBold">
                  {sharing ? 'Sharing…' : canNativeShare ? 'Share invite' : 'Copy invite'}
                </ThemedText>
              </Pressable>
              {shareNote ? (
                <ThemedText type="caption" accessibilityLiveRegion="polite" themeColor="textSecondary">
                  {shareNote}
                </ThemedText>
              ) : null}
              {friends.every((person) => person.invitedAt) ? (
                <ThemedText type="caption" themeColor="textSecondary">
                  Everyone on this bill has an invite.
                </ThemedText>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, sides, { paddingBottom: insets.bottom + Spacing.three }]}>
        <Pressable
          accessibilityRole="button"
          disabled={!canContinue || saving}
          onPress={() => (step === 1 ? setStep(2) : create())}
          style={({ pressed }) => [
            styles.primary,
            { backgroundColor: theme.text },
            (!canContinue || saving) && styles.disabled,
            pressed && styles.pressed,
          ]}>
          <ThemedText type="headline" style={{ color: theme.background }}>
            {step === 1 ? 'Continue' : 'Create Bill'}
          </ThemedText>
        </Pressable>
      </View>

      <ContactPicker
        visible={picking}
        takenNames={[profile.name, 'You', ...friends.map((person) => person.name)]}
        onClose={() => setPicking(false)}
        onAdd={addPeople}
      />
      <InviteSheet
        draft={
          invite
            ? draftInvite({
                fromName: profile.name,
                billName: name,
                friendCount: friends.length,
                recipients: invite,
              })
            : null
        }
        onClose={() => setInvite(null)}
        onShared={() => {
          if (invite) markInvited(invite);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...sheetColumn,
  },
  toolbarButton: {
    minWidth: MinTouch,
    minHeight: MinTouch,
    textAlign: 'right',
    justifyContent: 'center',
  },
  toolbarTitle: { flex: 1, minWidth: 0, textAlign: 'center' },
  step: { lineHeight: MinTouch },
  ring: { borderWidth: 2, borderRadius: 999 },
  content: { ...sheetColumn, gap: Spacing.three, paddingTop: Spacing.three },
  input: {
    minHeight: MinTouch + Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    fontSize: 17,
  },
  peopleBox: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.four,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: Radius.card,
  },
  peopleRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  addButton: {
    width: MinTouch + Spacing.two,
    height: MinTouch + Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: MinTouch },
  personActions: { flexDirection: 'row', alignItems: 'center' },
  inviteHit: {
    minHeight: MinTouch,
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  remove: {
    minWidth: MinTouch,
    minHeight: MinTouch,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  preview: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two },
  namePill: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  circle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cluster: {
    width: 170,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  clusterItem: { marginHorizontal: -4, marginVertical: -6 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  kindChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  kindEmoji: { fontSize: 18, lineHeight: 24 },
  inviteBlock: { gap: Spacing.two },
  share: {
    minHeight: MinTouch,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { ...sheetColumn, paddingTop: Spacing.two },
  primary: {
    minHeight: MinTouch + Spacing.two + Spacing.one,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.75 },
});
