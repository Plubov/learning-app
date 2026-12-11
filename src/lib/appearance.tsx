import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  DARK_TONE_NAMES,
  DEFAULT_DARK_TONE,
  DEFAULT_PASTEL,
  PASTEL_NAMES,
  resolveScheme,
  type AppearanceMode,
  type ColorScheme,
  type DarkTone,
  type DesignOverrides,
  type Pastel,
} from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const MODE_KEY = 'appearance_mode';
const PASTEL_KEY = 'appearance_pastel';
const DARK_TONE_KEY = 'appearance_dark_tone';
const OVERRIDES_KEY = 'design_overrides';

type Appearance = {
  /** What the learner chose: system, light or dark. */
  mode: AppearanceMode;
  /** The light-mode background colour. */
  pastel: Pastel;
  /** The dark-mode background colours. */
  darkTone: DarkTone;
  /** The scheme that applies now. */
  scheme: ColorScheme;
  /** False until the stored choice has been read. */
  loaded: boolean;
  setMode: (mode: AppearanceMode) => void;
  setPastel: (pastel: Pastel) => void;
  setDarkTone: (tone: DarkTone) => void;
  /** Values from the design panel; always empty outside development. */
  overrides: DesignOverrides;
  setOverrides: (overrides: DesignOverrides) => void;
};

const AppearanceContext = createContext<Appearance | null>(null);

/**
 * Light or dark mode and the background colour, chosen in Settings and
 * stored on this device only (like the keyboard layout): someone may want
 * dark mode on the phone and light mode on the computer.
 */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const device = useColorScheme();
  const [mode, setModeState] = useState<AppearanceMode>('system');
  const [pastel, setPastelState] = useState<Pastel>(DEFAULT_PASTEL);
  const [darkTone, setDarkToneState] = useState<DarkTone>(DEFAULT_DARK_TONE);
  const [loaded, setLoaded] = useState(false);
  const [overrides, setOverridesState] = useState<DesignOverrides>({});

  useEffect(() => {
    AsyncStorage.multiGet([MODE_KEY, PASTEL_KEY, OVERRIDES_KEY, DARK_TONE_KEY])
      .then(([[, storedMode], [, storedPastel], [, storedOverrides], [, storedTone]]) => {
        if (storedMode === 'light' || storedMode === 'dark' || storedMode === 'system') setModeState(storedMode);
        if (PASTEL_NAMES.includes(storedPastel as Pastel)) setPastelState(storedPastel as Pastel);
        if (DARK_TONE_NAMES.includes(storedTone as DarkTone)) setDarkToneState(storedTone as DarkTone);
        // The design panel exists only in development; the published app ignores old values.
        if (__DEV__ && storedOverrides) {
          try {
            setOverridesState(JSON.parse(storedOverrides) as DesignOverrides);
          } catch {
            // unreadable: start without overrides
          }
        }
      })
      .catch(() => {}) // the defaults stay
      .finally(() => setLoaded(true));
  }, []);

  function setMode(next: AppearanceMode) {
    setModeState(next);
    AsyncStorage.setItem(MODE_KEY, next).catch(() => {});
  }

  function setPastel(next: Pastel) {
    setPastelState(next);
    AsyncStorage.setItem(PASTEL_KEY, next).catch(() => {});
  }

  function setDarkTone(next: DarkTone) {
    setDarkToneState(next);
    AsyncStorage.setItem(DARK_TONE_KEY, next).catch(() => {});
  }

  function setOverrides(next: DesignOverrides) {
    if (!__DEV__) return;
    setOverridesState(next);
    AsyncStorage.setItem(OVERRIDES_KEY, JSON.stringify(next)).catch(() => {});
  }

  const value: Appearance = {
    mode,
    pastel,
    darkTone,
    scheme: resolveScheme(mode, device),
    loaded,
    setMode,
    setPastel,
    setDarkTone,
    overrides: __DEV__ ? overrides : {},
    setOverrides,
  };
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): Appearance {
  const appearance = useContext(AppearanceContext);
  if (!appearance) throw new Error('useAppearance must be used inside AppearanceProvider');
  return appearance;
}
