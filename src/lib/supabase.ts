// The Supabase client for sign-in and cloud sync. Finlio works fully offline
// without it: until the project URL and key are set (see docs/supabase-setup.md)
// `getSupabase()` resolves to null and everything stays on the device.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** True once the Supabase project is configured for this build. */
export const cloudConfigured = !!url && !!key;

let client: Promise<SupabaseClient> | null = null;

/**
 * The shared client, loaded on first use so the library stays out of app
 * start-up and out of the web server's render. Resolves to null when Supabase
 * isn't configured, or on the server, where there's no session to read.
 */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!url || !key || typeof window === 'undefined') return Promise.resolve(null);
  client ??= import('@supabase/supabase-js').then(({ createClient }) => {
    const supabase = createClient(url, key, {
      auth: {
        // AsyncStorage keeps the user signed in across launches, on phones and web.
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
    // Refresh the session only while the app is in the foreground, as Supabase advises.
    if (Platform.OS !== 'web') {
      AppState.addEventListener('change', (state) => {
        if (state === 'active') supabase.auth.startAutoRefresh();
        else supabase.auth.stopAutoRefresh();
      });
    }
    return supabase;
  });
  return client;
}
