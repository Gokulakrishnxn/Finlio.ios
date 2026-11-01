// Google Sign-In, used for "Continue with Google" and for Gmail import.
// The Google SDK keeps the session in the iOS keychain / Android account
// manager, so Finlio never stores tokens. Sign-in asks only for name, email
// and photo; Gmail access is requested separately, when the user connects it.
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
  type User,
} from '@react-native-google-signin/google-signin';

import { GMAIL_SCOPE } from '@/lib/gmail/api';

const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

/** False until the Google Cloud client IDs are set (see docs/gmail-setup.md). */
export const googleAvailable = !!iosClientId || !!webClientId;

export type GoogleProfile = { name: string; email: string; photo?: string };

let configured = false;
function configure() {
  if (configured) return;
  GoogleSignin.configure({ iosClientId, webClientId });
  configured = true;
}

const hasGmailScope = (scopes: string[] | undefined) => !!scopes?.includes(GMAIL_SCOPE);

/** Shows Google's account picker. Resolves null if the user cancels. */
async function signIn(): Promise<User | null> {
  configure();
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
  const user = await signIn();
  if (!user) return null;
  const { name, givenName, email, photo } = user.user;
  return { name: name ?? givenName ?? email.split('@')[0], email, photo: photo ?? undefined };
}

/** Grants Gmail read access, signing in first if needed. Returns the email, or null if declined. */
export async function connectGmail(): Promise<string | null> {
  configure();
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
  configure();
  if (!GoogleSignin.getCurrentUser()) {
    const restored = await GoogleSignin.signInSilently();
    if (restored.type !== 'success') return null;
  }
  const { accessToken } = await GoogleSignin.getTokens();
  return accessToken;
}

/** Revokes Finlio's Google access (including Gmail) and signs out. */
export async function disconnectGmail(): Promise<void> {
  configure();
  try {
    await GoogleSignin.revokeAccess();
  } finally {
    await GoogleSignin.signOut();
  }
}
