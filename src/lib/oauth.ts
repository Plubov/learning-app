/**
 * Signing in with another account (Google, Facebook) through Supabase Auth
 * ("OAuth": the learner signs in at Google, which tells Supabase who they
 * are). A provider only appears on the sign-in screen once it is switched on
 * in the Supabase dashboard, so nothing breaks before it is set up.
 *
 * On the web the whole page goes to Google and comes back to the app, and
 * supabase-js reads the session from the address. On phones a browser
 * window opens and the session is taken from the address it returns to.
 */
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase, supabaseConfig } from '@/lib/supabase';

export const OAUTH_PROVIDERS = ['google', 'facebook'] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

/** The providers switched on in Supabase Auth (its public settings). */
export async function enabledProviders(): Promise<OAuthProvider[]> {
  const response = await fetch(`${supabaseConfig.url}/auth/v1/settings`, {
    headers: { apikey: supabaseConfig.key },
  });
  if (!response.ok) return [];
  const settings = (await response.json()) as { external?: Record<string, unknown> };
  return OAUTH_PROVIDERS.filter((provider) => settings.external?.[provider] === true);
}

/**
 * The tokens in the address a sign-in returns to (after "#" or "?"), or
 * the error it reports. Pure, so it can be tested.
 */
export function sessionFromUrl(
  url: string,
): { access_token: string; refresh_token: string } | { error: string } | null {
  const query = url.includes('#') ? url.slice(url.indexOf('#') + 1) : (url.split('?')[1] ?? '');
  const params = new URLSearchParams(query);
  const error = params.get('error_description') ?? params.get('error');
  if (error) return { error };
  const access = params.get('access_token');
  const refresh = params.get('refresh_token');
  return access && refresh ? { access_token: access, refresh_token: refresh } : null;
}

/**
 * Starts signing in with `provider`. On the web the page leaves the app
 * (nothing more happens here); on phones it resolves once signed in, or
 * throws with the reason. A cancelled sign-in resolves quietly.
 */
export async function signInWith(provider: OAuthProvider): Promise<void> {
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (error) throw new Error(error.message);
    return;
  }
  const redirectTo = Linking.createURL('/');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw new Error(error.message);
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return;
  const session = sessionFromUrl(result.url);
  if (!session) throw new Error('No session in the answer');
  if ('error' in session) throw new Error(session.error);
  const set = await supabase.auth.setSession(session);
  if (set.error) throw new Error(set.error.message);
}
