import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/components/ui';
import { Brand, MinTouch, Radius, Spacing } from '@/constants/theme';
import {
  hasReference,
  importExpenses,
  learnCategory,
  useExpenses,
} from '@/data/expenses-store';
import { linkGmail, markGmailSynced, syncGmail, unlinkGmail, useGmail } from '@/data/gmail-store';
import { useCategories } from '@/data/category-store';
import type { Category, ExpenseSource } from '@/data/mock';
import { useMoney } from '@/hooks/use-money';
import { sheetColumn, useSheetSides } from '@/hooks/use-sheet-layout';
import { useTheme } from '@/hooks/use-theme';
import { GmailAuthError, type BankEmail } from '@/lib/gmail/api';
import { googleAvailable } from '@/lib/google-auth';
import { formatDay } from '@/lib/format';
import { categorize, type LearnedCategories } from '@/lib/messages/categorize';
import {
  parseMessage,
  splitMessages,
  type ParsedTransaction,
  type SkipReason,
} from '@/lib/messages/parse';

// Opened from a Shortcut there is nothing to go back to, so land on Expenses.
const close = () => (router.canGoBack() ? router.back() : router.replace('/expenses'));

const EMAIL_HINT = /dear (?:customer|sir|madam)|regards|automatically generated|do not reply/i;

/** One alert to review, from paste, a Shortcut, or Gmail. */
type Incoming = {
  text: string;
  source: ExpenseSource;
  /** When the email arrived; used if the alert itself has no date. */
  receivedAt?: string;
  /** Duplicate key when the alert has no bank reference (the Gmail message id). */
  fallbackReference?: string;
};

type Batch = { messages: Incoming[]; gmailSyncedAt?: string };

const fromPaste = (text: string): Batch => ({
  messages: splitMessages(text).map((t) => ({ text: t, source: EMAIL_HINT.test(t) ? 'email' : 'sms' })),
});

type Candidate = {
  tx: ParsedTransaction;
  source: ExpenseSource;
  date: string;
  reference?: string;
  suggested: Category;
  /** Already saved (same reference); left out of the import. */
  duplicate: boolean;
};

/** e.g. "UPI · A/c ••1234" or "Card ••4364", so the source is visible later. */
function noteFor(tx: ParsedTransaction): string | undefined {
  const account = tx.account ? `${tx.channel === 'card' ? 'Card' : 'A/c'} ••${tx.account}` : undefined;
  return [tx.channel === 'upi' ? 'UPI' : undefined, account].filter(Boolean).join(' · ') || undefined;
}

type Review = { candidates: Candidate[]; credits: number; skipped: Record<SkipReason, number> };

function review(messages: Incoming[], learned: LearnedCategories): Review {
  const result: Review = {
    candidates: [],
    credits: 0,
    skipped: { otp: 0, promotion: 0, 'not-a-transaction': 0, 'no-amount': 0 },
  };
  for (const message of messages) {
    const parsed = parseMessage(message.text);
    if (!parsed.ok) {
      result.skipped[parsed.reason] += 1;
    } else if (parsed.transaction.kind === 'credit') {
      result.credits += 1;
    } else {
      const tx = parsed.transaction;
      // The bank's reference also matches the same payment's SMS and email.
      const reference = tx.reference ?? message.fallbackReference;
      result.candidates.push({
        tx,
        source: message.source,
        date: tx.date ?? message.receivedAt ?? new Date().toISOString(),
        reference,
        suggested: categorize(tx, learned).category,
        duplicate: hasReference(reference),
      });
    }
  }
  return result;
}

/** `/import` reviews pasted bank alerts or Gmail; `/import?text=…` is opened by an iOS Shortcut. */
export default function ImportScreen() {
  const { text: linked } = useLocalSearchParams<{ text?: string }>();
  const { ready, learned } = useExpenses();
  const [text, setText] = useState(linked ?? '');
  const [batch, setBatch] = useState<Batch | null>(() => (linked?.trim() ? fromPaste(linked) : null));

  // References are checked against saved expenses, so wait for storage.
  if (!ready) return null;
  if (!batch) {
    return (
      <PasteStep
        text={text}
        onChangeText={setText}
        onReview={(value) => {
          setText(value);
          setBatch(fromPaste(value));
        }}
        onGmail={(emails, syncedAt) =>
          setBatch({
            gmailSyncedAt: syncedAt,
            messages: emails.map((e) => ({
              text: e.text,
              source: 'email',
              receivedAt: e.receivedAt,
              fallbackReference: `gmail:${e.id}`,
            })),
          })
        }
      />
    );
  }
  return <ReviewStep batch={batch} result={review(batch.messages, learned)} onBack={() => setBatch(null)} />;
}

function Toolbar({
  title,
  leading,
  onLeading,
  trailing,
  onTrailing,
}: {
  title: string;
  leading: string;
  onLeading: () => void;
  trailing?: string;
  onTrailing?: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const enabled = !!onTrailing;
  return (
    <View
      style={[
        styles.toolbar,
        sides,
        { paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.two },
      ]}>
      <Pressable accessibilityRole="button" onPress={onLeading} style={styles.toolbarButton}>
        <ThemedText style={{ color: theme.tint }}>{leading}</ThemedText>
      </Pressable>
      <ThemedText type="headline" accessibilityRole="header">
        {title}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        onPress={onTrailing}
        style={[styles.toolbarButton, styles.toolbarEnd]}>
        {trailing ? (
          <ThemedText type="headline" style={{ color: enabled ? theme.tint : theme.textSecondary }}>
            {trailing}
          </ThemedText>
        ) : null}
      </Pressable>
    </View>
  );
}

function PasteStep({
  text,
  onChangeText,
  onReview,
  onGmail,
}: {
  text: string;
  onChangeText: (text: string) => void;
  onReview: (text: string) => void;
  onGmail: (emails: BankEmail[], syncedAt: string) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();

  const [pasteError, setPasteError] = useState<string | null>(null);
  const paste = async () => {
    setPasteError(null);
    try {
      const clip = await Clipboard.getStringAsync();
      if (clip.trim()) onReview(clip);
      else setPasteError('The clipboard is empty. Copy a bank message first.');
    } catch {
      // Browsers can refuse clipboard access; typing or pasting into the box still works.
      setPasteError('Finlio couldn’t read the clipboard. Paste into the box below instead.');
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <Toolbar
        title="Import Messages"
        leading="Cancel"
        onLeading={close}
        trailing="Next"
        onTrailing={text.trim() ? () => onReview(text) : undefined}
      />
      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, sides, { paddingBottom: insets.bottom + Spacing.five }]}>
        <ThemedText type="small" themeColor="textSecondary">
          Paste bank SMS, UPI alerts or bank emails. Finlio reads the amount and payee and
          suggests a category. Messages stay on this device.
        </ThemedText>

        <GmailCard onEmails={onGmail} />

        <Pressable
          accessibilityRole="button"
          onPress={paste}
          style={({ pressed }) => [
            styles.primaryButton,
            { backgroundColor: theme.tint },
            pressed && styles.pressed,
          ]}>
          <Icon name={{ ios: 'doc.on.clipboard', android: 'content_paste' }} size={18} color="#FFFFFF" />
          <ThemedText type="headline" style={styles.onTint}>
            Paste from Clipboard
          </ThemedText>
        </Pressable>
        {pasteError ? (
          <ThemedText type="caption" themeColor="textSecondary" accessibilityLiveRegion="polite">
            {pasteError}
          </ThemedText>
        ) : null}

        <Section>
          <TextInput
            value={text}
            onChangeText={onChangeText}
            placeholder={'Or type / paste here. Separate messages with a blank line.'}
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Messages to import"
            multiline
            style={[styles.messages, { color: theme.text }]}
          />
        </Section>

        <ShortcutsGuide />
      </ScrollView>
    </View>
  );
}

function GmailCard({ onEmails }: { onEmails: (emails: BankEmail[], syncedAt: string) => void }) {
  const theme = useTheme();
  const gmail = useGmail();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!googleAvailable) {
    return (
      <Section title="Gmail">
        <ThemedText type="small" themeColor="textSecondary">
          {Platform.OS === 'web'
            ? 'Importing bank emails from Gmail works in the iPhone and Android app.'
            : 'Gmail import isn’t set up in this build yet.'}
        </ThemedText>
      </Section>
    );
  }

  const check = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!gmail.email && !(await linkGmail())) return;
      const { emails, startedAt } = await syncGmail();
      if (emails.length === 0) {
        await markGmailSynced(startedAt);
        setError('No new bank alerts in Gmail.');
        return;
      }
      onEmails(emails, startedAt);
    } catch (e) {
      setError(
        e instanceof GmailAuthError
          ? 'Gmail access ended. Connect again to keep importing.'
          : 'Couldn’t reach Gmail. Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const lastChecked = gmail.lastSync ? `Last checked ${formatDay(gmail.lastSync)}` : 'Looks back 30 days';

  return (
    <Section title="Gmail">
      <ThemedText type="small" themeColor="textSecondary">
        {gmail.email
          ? `${gmail.email} · ${lastChecked}`
          : 'Connect Gmail to import bank alert emails. Finlio only reads alerts, on this device.'}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy, disabled: busy }}
        disabled={busy}
        onPress={check}
        style={({ pressed }) => [
          styles.secondaryButton,
          { backgroundColor: theme.backgroundSelected },
          pressed && styles.pressed,
        ]}>
        {busy ? (
          <ActivityIndicator color={theme.text} />
        ) : (
          <Icon name={{ ios: 'envelope.fill', android: 'mail' }} size={18} color={theme.text} />
        )}
        <ThemedText type="headline">{gmail.email ? 'Check Gmail' : 'Connect Gmail'}</ThemedText>
      </Pressable>
      {error ? (
        <ThemedText type="caption" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
      {gmail.email ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void unlinkGmail()}
          hitSlop={12}
          style={styles.disconnect}>
          <ThemedText type="caption" style={{ color: Brand.negative }}>
            Disconnect Gmail
          </ThemedText>
        </Pressable>
      ) : null}
    </Section>
  );
}

/** iOS has no SMS API for apps; a Shortcuts automation forwards alerts instead. */
function ShortcutsGuide() {
  if (Platform.OS === 'android') {
    return (
      <Section title="Automatic import">
        <ThemedText type="small" themeColor="textSecondary">
          Reading bank SMS automatically on Android is coming soon. Until then, paste or share
          messages to Finlio.
        </ThemedText>
      </Section>
    );
  }
  const steps = [
    'Open the Shortcuts app, go to Automation and tap +.',
    'Choose Message, then Message Contains and enter “debited”. Choose Run Immediately.',
    'Add the action “URL Encode” with the Shortcut Input (the message).',
    'Add “Open URLs” with: finlio://import?text= followed by the URL Encoded Text.',
    'Repeat with “spent” and “sent Rs” so card and UPI alerts are covered too.',
  ];
  return (
    <Section title="Import automatically on iPhone">
      <ThemedText type="small" themeColor="textSecondary">
        iOS doesn’t let apps read your messages. A Shortcuts automation can send each bank alert
        to Finlio as it arrives, so you only confirm it.
      </ThemedText>
      {steps.map((step, i) => (
        <View key={step} style={styles.step}>
          <View style={[styles.stepNumber, { backgroundColor: Brand.purple }]}>
            <ThemedText type="smallBold" style={styles.onTint}>
              {i + 1}
            </ThemedText>
          </View>
          <ThemedText type="small" style={styles.flex}>
            {step}
          </ThemedText>
        </View>
      ))}
    </Section>
  );
}

const SKIP_LABELS: Record<SkipReason, string> = {
  otp: 'OTP',
  promotion: 'offer',
  'not-a-transaction': 'not a payment',
  'no-amount': 'no amount found',
};

function ReviewStep({ batch, result, onBack }: { batch: Batch; result: Review; onBack: () => void }) {
  const theme = useTheme();
  const money = useMoney();
  const insets = useSafeAreaInsets();
  const sides = useSheetSides();
  const { candidates } = result;
  const { list: categoryList, meta: categoryMeta } = useCategories();

  const [excluded, setExcluded] = useState<Set<number>>(() => new Set());
  const [chosen, setChosen] = useState<Record<number, Category>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const included = candidates
    .map((c, i) => ({ ...c, index: i }))
    .filter((c) => !c.duplicate && !excluded.has(c.index));
  const categoryOf = (i: number) => chosen[i] ?? candidates[i].suggested;

  const toggle = (i: number) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const save = async () => {
    setSaving(true);
    try {
      await importExpenses(
        included.map(({ tx, source, date, reference, index }) => ({
          title: tx.merchant,
          amount: tx.amount,
          category: categoryOf(index),
          date,
          note: noteFor(tx),
          source,
          reference,
        })),
      );
      if (batch.gmailSyncedAt) await markGmailSynced(batch.gmailSyncedAt);
      // Remember corrections so the next alert from this merchant is right.
      await Promise.all(
        included
          .filter(({ index }) => chosen[index] && chosen[index] !== candidates[index].suggested)
          .map(({ tx, index }) => learnCategory(tx.merchant, chosen[index])),
      );
      close();
    } finally {
      setSaving(false);
    }
  };

  const skippedParts = (Object.keys(result.skipped) as SkipReason[])
    .filter((r) => result.skipped[r] > 0)
    .map((r) => `${result.skipped[r]} ${SKIP_LABELS[r]}`);
  if (result.credits) {
    skippedParts.unshift(`${result.credits} money received (income isn’t tracked yet)`);
  }

  const count = included.length;

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <Toolbar
        title="Review"
        leading="Back"
        onLeading={onBack}
        trailing="Add"
        onTrailing={count > 0 && !saving ? save : undefined}
      />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, sides, { paddingBottom: insets.bottom + Spacing.five }]}>
        {candidates.length === 0 ? (
          <Section style={styles.empty}>
            <ThemedText type="headline">No expenses found</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              Finlio looks for alerts like “Rs 250 debited from A/c XX1234 to SWIGGY”.
            </ThemedText>
          </Section>
        ) : (
          <Section title={`${candidates.length} found`}>
            {candidates.map((c, i) => {
              const meta = categoryMeta(categoryOf(i));
              const on = !c.duplicate && !excluded.has(i);
              return (
                <View key={i} style={[styles.candidate, !on && styles.dimmed]}>
                  <View style={styles.candidateRow}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on, disabled: c.duplicate }}
                      accessibilityLabel={`Include ${c.tx.merchant}`}
                      disabled={c.duplicate}
                      onPress={() => toggle(i)}
                      style={styles.check}>
                      <Icon
                        name={
                          on
                            ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                            : { ios: 'circle', android: 'radio_button_unchecked' }
                        }
                        size={24}
                        color={on ? theme.tint : theme.textSecondary}
                      />
                    </Pressable>
                    <View style={styles.flex}>
                      <ThemedText type="headline" numberOfLines={1}>
                        {c.tx.merchant}
                      </ThemedText>
                      <ThemedText type="caption" themeColor="textSecondary">
                        {c.duplicate
                          ? 'Already added'
                          : `${formatDay(c.date)} · ${c.source === 'email' ? 'Email' : 'SMS'}`}
                      </ThemedText>
                    </View>
                    <ThemedText type="headline">{money.format(c.tx.amount)}</ThemedText>
                  </View>

                  {c.duplicate ? null : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Category: ${meta.label}. Change`}
                      onPress={() => setEditing(editing === i ? null : i)}
                      style={[styles.chip, styles.categoryButton, { backgroundColor: meta.color }]}>
                      <Icon name={meta.icon} size={14} color="#FFFFFF" />
                      <ThemedText type="smallBold" style={styles.onTint}>
                        {meta.label}
                      </ThemedText>
                      <Icon
                        name={{ ios: 'chevron.down', android: 'expand_more' }}
                        size={12}
                        color="#FFFFFF"
                      />
                    </Pressable>
                  )}

                  {editing === i ? (
                    <View style={styles.chips} accessibilityRole="radiogroup">
                      {categoryList.map(({ id: cat, ...m }) => {
                        const selected = cat === categoryOf(i);
                        return (
                          <Pressable
                            key={cat}
                            accessibilityRole="radio"
                            accessibilityState={{ selected }}
                            accessibilityLabel={m.label}
                            onPress={() => {
                              setChosen((prev) => ({ ...prev, [i]: cat }));
                              setEditing(null);
                            }}
                            style={[
                              styles.chip,
                              { backgroundColor: selected ? m.color : theme.backgroundSelected },
                            ]}>
                            <Icon name={m.icon} size={14} color={selected ? '#FFFFFF' : theme.text} />
                            <ThemedText
                              type="smallBold"
                              style={{ color: selected ? '#FFFFFF' : theme.text }}>
                              {m.label}
                            </ThemedText>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Section>
        )}

        {skippedParts.length ? (
          <ThemedText type="caption" themeColor="textSecondary" style={styles.skipped}>
            Skipped: {skippedParts.join(', ')}.
          </ThemedText>
        ) : null}

        {count > 0 ? (
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={save}
            style={({ pressed }) => [
              styles.primaryButton,
              { backgroundColor: theme.tint },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="headline" style={styles.onTint}>
              Add {count} {count === 1 ? 'Expense' : 'Expenses'}
            </ThemedText>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
  onTint: { color: '#FFFFFF' },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.two,
    ...sheetColumn,
  },
  toolbarButton: { minWidth: 64, minHeight: MinTouch, justifyContent: 'center' },
  toolbarEnd: { alignItems: 'flex-end' },
  content: { ...sheetColumn, gap: Spacing.three },
  primaryButton: {
    flexDirection: 'row',
    gap: Spacing.two,
    minHeight: MinTouch + Spacing.two,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButton: {
    flexDirection: 'row',
    gap: Spacing.two,
    minHeight: MinTouch,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disconnect: { alignSelf: 'flex-start' },
  messages: {
    fontSize: 15,
    minHeight: 140,
    padding: 0,
    textAlignVertical: 'top',
    outlineWidth: 0,
  },
  step: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', paddingVertical: Spacing.five },
  candidate: { gap: Spacing.two, paddingVertical: Spacing.one },
  candidateRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dimmed: { opacity: 0.5 },
  check: { minWidth: MinTouch - Spacing.two, minHeight: MinTouch, justifyContent: 'center' },
  categoryButton: { alignSelf: 'flex-start', marginLeft: MinTouch - Spacing.two + Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  skipped: { paddingHorizontal: Spacing.two },
});
