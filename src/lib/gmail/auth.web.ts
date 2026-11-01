// Google Sign-In's web build is sponsor-only, so Gmail import is iOS/Android.
export const gmailAvailable = false;

const unsupported = () => Promise.reject(new Error('Gmail import is available in the mobile app.'));

export const connectGmail: () => Promise<string | null> = unsupported;
export const gmailAccessToken: () => Promise<string | null> = unsupported;
export const disconnectGmail: () => Promise<void> = unsupported;
