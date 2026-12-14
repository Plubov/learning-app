import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from '@/lib/database.types';

// Expo copies EXPO_PUBLIC_* variables from .env into the app at build time.
// They must be read as written here (process.env.NAME), not dynamically.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. ' +
      'Copy .env.example to .env, fill it in, and restart `npx expo start`.',
  );
}

/** The project's address and public key, for the few requests made without the client. */
export const supabaseConfig = { url: supabaseUrl, key: supabasePublishableKey };

/** The one Supabase client the whole app shares. */
// <Database> makes every query typed from the generated schema types.
export const supabase = createClient<Database>(supabaseUrl, supabasePublishableKey, {
  auth: {
    // On the web supabase-js keeps the session in localStorage by itself
    // (and in memory during server-side builds). Phones have no localStorage,
    // so the session is kept in AsyncStorage there.
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // On the web, signing in with Google or Facebook comes back to the app
    // with the session in the address, which supabase-js reads. On phones
    // the session is taken from the address by src/lib/oauth.ts instead.
    detectSessionInUrl: Platform.OS === 'web',
  },
});

// On phones, refresh the login token only while the app is in the foreground,
// as recommended by Supabase for React Native.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
