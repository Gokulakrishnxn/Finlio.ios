// Google Sign-In, used for "Continue with Google" and for Gmail import.
// The Google SDK keeps the session in the iOS keychain / Android account
// manager, so Finlio never stores tokens. Sign-in asks only for name, email
// and photo; Gmail access is requested separately, when the user connects it.
//
// Importing the package calls the native module immediately. Expo Go does not
// include it, so load the package only after confirming this binary has it.
import { TurboModuleRegistry } from 'react-native';
import type { User } from '@react-native-google-signin/google-signin';

import { GMAIL_SCOPE } from '@/lib/gmail/api';

const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

const nativePresent = TurboModuleRegistry.get('RNGoogleSignin') != null;

/** False in Expo Go, and until the Google Cloud client IDs are set (see docs/gmail-setup.md). */
export const googleAvailable = nativePresent && (!!iosClientId || !!webClientId);

type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

function google(): Promise<GoogleSigninModule> {
  return import('@react-native-google-signin/google-signin');
}

export type GoogleProfile = { name: string; email: string; photo?: string };

let configured: Promise<void> | null = null;
function configure(): Promise<void> {
  configured ??= google().then(({ GoogleSignin }) => {
    GoogleSignin.configure({ iosClientId, webClientId });
  });
  return configured;
}

const hasGmailScope = (scopes: string[] | undefined) => !!scopes?.includes(GMAIL_SCOPE);

/** Shows Google's account picker. Resolves null if the user cancels. */
async function signIn(): Promise<User | null> {
  await configure();
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = await google();
  try {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    return isSuccessResponse(response) ? response.data : null;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw error;
  }
}

/** "Continue with Google": the account's name, email and photo, or null if cancelled. */
export async function signInWithGoogle(): Promise<GoogleProfile | null> {
  if (!nativePresent) return null;
  const user = await signIn();
  if (!user) return null;
  const { name, givenName, email, photo } = user.user;
  return { name: name ?? givenName ?? email.split('@')[0], email, photo: photo ?? undefined };
}

/** Grants Gmail read access, signing in first if needed. Returns the email, or null if declined. */
export async function connectGmail(): Promise<string | null> {
  if (!nativePresent) return null;
  await configure();
  const { GoogleSignin, isSuccessResponse } = await google();
  const user = GoogleSignin.getCurrentUser() ?? (await signIn());
  if (!user) return null;
  // Users can untick Gmail on the consent screen; only continue if it was granted.
  if (!hasGmailScope(user.scopes)) {
    const added = await GoogleSignin.addScopes({ scopes: [GMAIL_SCOPE] });
    if (!added || !isSuccessResponse(added) || !hasGmailScope(added.data.scopes)) return null;
  }
  return user.user.email;
}

/** A fresh access token for the signed-in account, or null if sign-in is needed again. */
export async function gmailAccessToken(): Promise<string | null> {
  if (!nativePresent) return null;
  await configure();
  const { GoogleSignin } = await google();
  if (!GoogleSignin.getCurrentUser()) {
    const restored = await GoogleSignin.signInSilently();
    if (restored.type !== 'success') return null;
  }
  const { accessToken } = await GoogleSignin.getTokens();
  return accessToken;
}

/** Revokes Finlio's Google access (including Gmail) and signs out. */
export async function disconnectGmail(): Promise<void> {
  if (!nativePresent) return;
  await configure();
  const { GoogleSignin } = await google();
  try {
    await GoogleSignin.revokeAccess();
  } finally {
    await GoogleSignin.signOut();
  }
}
