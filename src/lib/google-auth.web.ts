// Google Sign-In's web build is sponsor-only, so Google sign-in and Gmail
// import are iOS/Android features.
export const googleAvailable = false;

export type GoogleProfile = { name: string; email: string; photo?: string };

const unsupported = () => Promise.reject(new Error('Google sign-in is available in the mobile app.'));

export const signInWithGoogle: () => Promise<GoogleProfile | null> = unsupported;
export const connectGmail: () => Promise<string | null> = unsupported;
export const gmailAccessToken: () => Promise<string | null> = unsupported;
export const disconnectGmail: () => Promise<void> = unsupported;
