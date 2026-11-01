// The user's profile and Finlio Pro state, stored on the device.
// Subscription state is a local stand-in: once App Store / Play billing is
// connected, `startTrial` and `cancelSubscription` hand off to the store and
// this records what the store reports.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { user } from '@/data/mock';
import { DEFAULT_CURRENCY } from '@/lib/format';
import {
  subscriptionStatus,
  type SubscriptionState,
  type SubscriptionStatus,
} from '@/lib/subscription';

const KEY = 'finlio.account.v1';

export type Profile = {
  name: string;
  email?: string;
  /** Local file (or data URL on web) of the chosen profile photo. */
  photoUri?: string;
};

/** On/off settings from the Settings screen. */
export type Preferences = {
  /** Ask for Face ID or fingerprint when Finlio opens. */
  appLock: boolean;
  spendingAlerts: boolean;
  streakReminder: boolean;
};

type Account = {
  ready: boolean;
  profile: Profile;
  subscription: SubscriptionState;
  /** ISO 4217 code amounts are shown in. Amounts are not converted when it changes. */
  currency: string;
  /** True once the first-launch welcome flow has been finished or skipped. */
  onboarded: boolean;
  /** How the user signed in on the welcome screen, if they did. */
  signInMethod?: 'google' | 'phone';
  preferences: Preferences;
};

const empty: Account = {
  ready: false,
  profile: { name: user.firstName },
  subscription: {},
  currency: DEFAULT_CURRENCY,
  onboarded: false,
  preferences: { appLock: false, spendingAlerts: true, streakReminder: true },
};
let snapshot: Account = empty;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: Partial<Account>) {
  snapshot = { ...snapshot, ready: true, ...next };
  listeners.forEach((l) => l());
}

function save() {
  const { profile, subscription, currency, onboarded, signInMethod, preferences } = snapshot;
  return AsyncStorage.setItem(
    KEY,
    JSON.stringify({ profile, subscription, currency, onboarded, signInMethod, preferences }),
  );
}

function load() {
  loading ??= (async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const saved = raw ? (JSON.parse(raw) as Partial<Omit<Account, 'ready'>>) : {};
      // Saves from before a preference existed keep its default.
      publish({ ...saved, preferences: { ...empty.preferences, ...saved.preferences } });
    } catch {
      publish({});
    }
  })();
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

export function useAccount(): Account & { status: SubscriptionStatus } {
  const account = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => empty,
  );
  return { ...account, status: subscriptionStatus(account.subscription) };
}

/** The user's name, for places outside React such as cloud sync. */
export async function profileName(): Promise<string> {
  await load();
  return snapshot.profile.name;
}

export async function completeOnboarding(): Promise<void> {
  await load();
  if (snapshot.onboarded) return;
  publish({ onboarded: true });
  await save();
}

/** Fills the profile from the Google account chosen on the welcome screen. */
export async function signedInWithGoogle(google: { name: string; email: string; photo?: string }) {
  await load();
  const previous = snapshot.profile.photoUri;
  publish({
    signInMethod: 'google',
    profile: { name: google.name, email: google.email, photoUri: google.photo ?? previous },
  });
  await save();
}

export async function setPreference<K extends keyof Preferences>(
  key: K,
  value: Preferences[K],
): Promise<void> {
  await load();
  publish({ preferences: { ...snapshot.preferences, [key]: value } });
  await save();
}

export async function setCurrency(currency: string): Promise<void> {
  await load();
  if (snapshot.currency === currency) return;
  publish({ currency });
  await save();
}

export async function updateProfile(changes: Partial<Omit<Profile, 'photoUri'>>): Promise<void> {
  await load();
  publish({ profile: { ...snapshot.profile, ...changes } });
  await save();
}

function deleteLocalPhoto(uri: string | undefined) {
  if (!uri || Platform.OS === 'web') return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already gone; nothing to clean up.
  }
}

/**
 * Keeps a copy of the picked photo in the app's documents folder; the picker's
 * file lives in a cache the system may clear.
 */
export async function setProfilePhoto(pickedUri: string): Promise<void> {
  await load();
  let uri = pickedUri;
  if (Platform.OS !== 'web') {
    const dir = new Directory(Paths.document, 'profile');
    if (!dir.exists) dir.create();
    const dest = new File(dir, `avatar-${Date.now()}.jpg`);
    new File(pickedUri).copy(dest);
    uri = dest.uri;
  }
  const previous = snapshot.profile.photoUri;
  publish({ profile: { ...snapshot.profile, photoUri: uri } });
  await save();
  deleteLocalPhoto(previous);
}

export async function removeProfilePhoto(): Promise<void> {
  await load();
  const previous = snapshot.profile.photoUri;
  publish({ profile: { ...snapshot.profile, photoUri: undefined } });
  await save();
  deleteLocalPhoto(previous);
}

export async function startTrial(): Promise<void> {
  await load();
  if (snapshot.subscription.trialStartedAt) return;
  publish({ subscription: { trialStartedAt: new Date().toISOString() } });
  await save();
}

export async function cancelSubscription(): Promise<void> {
  await load();
  publish({ subscription: { ...snapshot.subscription, cancelledAt: new Date().toISOString() } });
  await save();
}
