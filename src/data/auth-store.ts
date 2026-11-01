// Who is signed in to Finlio's cloud, if anyone. Sign-in is by a link sent to
// the user's email: free, and no password to remember. The link opens Finlio
// (or the web app) with the session in the URL, which `openAuthLink` reads.
import * as Linking from 'expo-linking';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { authLinkParams } from '@/lib/auth-link';
import { cloudConfigured, getSupabase } from '@/lib/supabase';

export type Auth = {
  /** False until the saved session has been read. */
  ready: boolean;
  userId?: string;
  email?: string;
  /** Why the last sign-in link didn't work, such as an expired link. */
  linkError?: string;
};

const empty: Auth = { ready: !cloudConfigured };
let snapshot: Auth = empty;
let started = false;
const listeners = new Set<() => void>();

function publish(next: Auth) {
  snapshot = next;
  listeners.forEach((l) => l());
}

async function start() {
  if (started) return;
  started = true;
  const supabase = await getSupabase();
  if (!supabase) return;
  // Fires once with the saved session, then on every sign-in, sign-out and refresh.
  supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user;
    if (user?.id === snapshot.userId && snapshot.ready) return;
    // A bad-link message stays until the user signs in.
    const linkError = user ? undefined : snapshot.linkError;
    publish({ ready: true, userId: user?.id, email: user?.email, linkError });
  });

  // A sign-in link that opened the app, now or later.
  if (Platform.OS === 'web') {
    void openAuthLink(window.location.href);
  } else {
    const initial = await Linking.getInitialURL();
    if (initial) void openAuthLink(initial);
    Linking.addEventListener('url', ({ url }) => void openAuthLink(url));
  }
}

/** Signs in from a link in the sign-in email. Ignores any other URL. */
async function openAuthLink(url: string) {
  const params = authLinkParams(url);
  const supabase = await getSupabase();
  if (!supabase) return;
  let error: string | undefined;
  if (params.access_token && params.refresh_token) {
    const result = await supabase.auth.setSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
    });
    error = result.error?.message;
  } else if (params.error_description || params.error) {
    error = params.error_description ?? params.error;
  } else {
    return;
  }
  if (error) {
    publish({
      ...snapshot,
      linkError: /expired|invalid/i.test(error)
        ? 'That sign-in link has expired. Send a new one.'
        : error,
    });
  }
  // Keep tokens out of the address bar and browser history.
  if (Platform.OS === 'web') window.history.replaceState(null, '', window.location.pathname);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void start();
  return () => listeners.delete(listener);
}

export function useAuth(): Auth {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => empty,
  );
}

/** Calls `listener` whenever the signed-in user changes. */
export function onUserChange(listener: (userId: string | undefined) => void): () => void {
  let last = snapshot.userId;
  return subscribe(() => {
    if (snapshot.userId === last) return;
    last = snapshot.userId;
    listener(last);
  });
}

export function currentUserId(): string | undefined {
  return snapshot.userId;
}

/** Turns Supabase's error into a sentence for the user. */
function message(error: { message?: string; status?: number } | null, fallback: string) {
  if (!error) return null;
  if (error.status === 429) return 'Too many tries. Wait a minute and try again.';
  return error.message || fallback;
}

/** Where the sign-in link brings the user back to: this web app, or Finlio on the phone. */
function returnUrl(path: string) {
  return Platform.OS === 'web' ? `${window.location.origin}/${path}` : Linking.createURL(path);
}

/** Emails a sign-in link, creating the account on first use. Returns an error, if any. */
export async function sendSignInLink(
  email: string,
  returnPath = 'account',
): Promise<string | null> {
  const supabase = await getSupabase();
  if (!supabase) return 'Cloud sync isn’t set up in this build.';
  publish({ ...snapshot, linkError: undefined });
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: true, emailRedirectTo: returnUrl(returnPath) },
  });
  return message(error, 'Couldn’t send the link. Check the email and try again.');
}

/** Signs out. Everything already on this device stays here. */
export async function signOut(): Promise<void> {
  await (await getSupabase())?.auth.signOut();
}
