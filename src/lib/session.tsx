import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { isOnline } from '@/lib/network';
import { supabase, supabaseConfig } from '@/lib/supabase';

/** How long a start waits for supabase-js before opening with the kept session. */
const KEPT_SESSION_WAIT_MS = 3000;

/** Where supabase-js keeps the session on the device (its default key; localStorage on the web). */
const STORAGE_KEY = `sb-${new URL(supabaseConfig.url).hostname.split('.')[0]}-auth-token`;

/**
 * The session kept on the device, if any. At start supabase-js renews an
 * expired login token (they last an hour); without a connection that fails
 * and it reports no session, although the learner is still signed in (it
 * removes the kept session only when the sign-in was really refused). The
 * kept session is then used, so the app opens offline instead of showing
 * the sign-in page; the token is renewed once the connection is back.
 */
async function keptSession(): Promise<Session | null> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const session = JSON.parse(stored) as Partial<Session>;
    return session.user && session.refresh_token ? (session as Session) : null;
  } catch {
    return null;
  }
}

type SessionState = {
  /** The logged-in user's session, or null when logged out. */
  session: Session | null;
  /** True until Supabase has reported whether a saved session exists. */
  isLoading: boolean;
};

const SessionContext = createContext<SessionState | null>(null);

/** Keeps track of who is logged in and shares it with every screen below it. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, isLoading: true });

  useEffect(() => {
    // Fires once right away with the saved session (or null), then on every
    // sign-in, sign-out and token refresh.
    let events = 0; // a later event (sign-in, renewed token) wins over the kept session
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const number = ++events;
      if (event === 'INITIAL_SESSION' && session === null) {
        keptSession().then((kept) => number === events && setState({ session: kept, isLoading: false }));
        return;
      }
      setState({ session, isLoading: false });
    });
    // Renewing the token without a connection is retried for about half a
    // minute before supabase-js reports anything. Meanwhile the kept session
    // opens the app: at once when the device knows it is offline, otherwise
    // after a short wait. A session supabase-js reports later replaces it.
    const timer = setTimeout(
      () => {
        if (events > 0) return;
        keptSession().then((kept) => {
          if (events === 0 && kept) setState({ session: kept, isLoading: false });
        });
      },
      isOnline() ? KEPT_SESSION_WAIT_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  return <SessionContext value={state}>{children}</SessionContext>;
}

export function useSession(): SessionState {
  const value = use(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside <SessionProvider>');
  }
  return value;
}
