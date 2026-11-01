// Google sign-in for Gmail import. The Google SDK keeps the session in the
// iOS keychain / Android account manager, so Finlio never stores tokens.
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { GMAIL_SCOPE } from './api';

const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

/** False until the Google Cloud client IDs are set (see docs/gmail-setup.md). */
export const gmailAvailable = !!iosClientId || !!webClientId;

let configured = false;
function configure() {
  if (configured) return;
  GoogleSignin.configure({ iosClientId, webClientId, scopes: [GMAIL_SCOPE] });
  configured = true;
}

const hasGmailScope = (scopes: string[] | undefined) => !!scopes?.includes(GMAIL_SCOPE);

/** Shows Google's sign-in and consent. Returns the account email, or null if cancelled. */
export async function connectGmail(): Promise<string | null> {
  configure();
  try {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null;
    // Users can untick Gmail on the consent screen; ask again just for it.
    if (!hasGmailScope(response.data.scopes)) {
      const added = await GoogleSignin.addScopes({ scopes: [GMAIL_SCOPE] });
      if (!added || !isSuccessResponse(added) || !hasGmailScope(added.data.scopes)) {
        await GoogleSignin.signOut();
        return null;
      }
    }
    return response.data.user.email;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw error;
  }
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

/** Revokes Finlio's Gmail access with Google and signs out. */
export async function disconnectGmail(): Promise<void> {
  configure();
  try {
    await GoogleSignin.revokeAccess();
  } finally {
    await GoogleSignin.signOut();
  }
}
