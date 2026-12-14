import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

/** Whether the app is on view: on a phone not in the background, on the web the tab visible. */
function isActiveNow(): boolean {
  if (AppState.currentState !== 'active') return false;
  if (Platform.OS === 'web' && typeof document !== 'undefined') return document.visibilityState === 'visible';
  return true;
}

/**
 * True while the app is on view. On a phone it turns false when another
 * app comes to the front or the phone goes to standby. On the web it turns
 * false when the tab is hidden (another tab, the window minimised, the
 * phone on standby); another program in front of a still visible window
 * does not count as leaving.
 */
export function useAppActive(): boolean {
  const [active, setActive] = useState(isActiveNow);

  useEffect(() => {
    const update = () => setActive(isActiveNow());
    const subscription = AppState.addEventListener('change', update);
    const web = Platform.OS === 'web' && typeof document !== 'undefined';
    if (web) document.addEventListener('visibilitychange', update);
    return () => {
      subscription?.remove();
      if (web) document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return active;
}
