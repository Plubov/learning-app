import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  DEFAULT_DESIGN,
  DESIGN_NAMES,
  resolveScheme,
  type AppearanceMode,
  type ColorScheme,
  type DesignName,
  type DesignOverrides,
} from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const MODE_KEY = 'appearance_mode';
// A new name on 2027-01-02, when Original became the default: an earlier
// choice among the single-colour designs is not taken over.
const DESIGN_KEY = 'appearance_design_2';
const OVERRIDES_KEY = 'design_overrides';

type Appearance = {
  /** What the learner chose: system, light or dark. */
  mode: AppearanceMode;
  /** The chosen design (its colour, in light and dark mode). */
  design: DesignName;
  /** The scheme that applies now. */
  scheme: ColorScheme;
  /** False until the stored choice has been read. */
  loaded: boolean;
  setMode: (mode: AppearanceMode) => void;
  setDesign: (design: DesignName) => void;
  /** Values from the design panel; always empty outside development. */
  overrides: DesignOverrides;
  setOverrides: (overrides: DesignOverrides) => void;
};

const AppearanceContext = createContext<Appearance | null>(null);

/**
 * Light or dark mode and the design, chosen in Settings and
 * stored on this device only (like the keyboard layout): someone may want
 * dark mode on the phone and light mode on the computer.
 */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const device = useColorScheme();
  const [mode, setModeState] = useState<AppearanceMode>('system');
  const [design, setDesignState] = useState<DesignName>(DEFAULT_DESIGN);
  const [loaded, setLoaded] = useState(false);
  const [overrides, setOverridesState] = useState<DesignOverrides>({});

  useEffect(() => {
    AsyncStorage.multiGet([MODE_KEY, DESIGN_KEY, OVERRIDES_KEY])
      .then(([[, storedMode], [, storedDesign], [, storedOverrides]]) => {
        if (storedMode === 'light' || storedMode === 'dark' || storedMode === 'system') setModeState(storedMode);
        if (DESIGN_NAMES.includes(storedDesign as DesignName)) setDesignState(storedDesign as DesignName);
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

  function setDesign(next: DesignName) {
    setDesignState(next);
    AsyncStorage.setItem(DESIGN_KEY, next).catch(() => {});
  }

  function setOverrides(next: DesignOverrides) {
    if (!__DEV__) return;
    setOverridesState(next);
    AsyncStorage.setItem(OVERRIDES_KEY, JSON.stringify(next)).catch(() => {});
  }

  const value: Appearance = {
    mode,
    design,
    scheme: resolveScheme(mode, device),
    loaded,
    setMode,
    setDesign,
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
