// Phone sign-in with a one-time SMS code. Sending and checking codes needs an
// auth provider (e.g. Firebase Authentication); none is connected yet, so the
// phone screen explains that instead of pretending to verify.

/** True once an SMS provider is connected. */
export const phoneAuthAvailable = false;

export async function sendPhoneCode(_phone: string): Promise<void> {
  throw new Error('Phone sign-in needs an SMS provider.');
}
