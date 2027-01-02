import { createContext, useContext } from 'react';

import { designTokens, themeColors, type HeroColors } from '@/constants/theme';
import { useAppearance } from '@/lib/appearance';

/** Other colours for the blocks of colour, set by HeroTone. */
export const HeroToneContext = createContext<HeroColors | null>(null);

/**
 * The app's colours: light or dark as chosen in Settings (or as the device
 * is set) in the chosen design, plus any colours being tried out in the
 * design panel (development only).
 */
export function useTheme() {
  const { scheme, design, overrides } = useAppearance();
  const tone = useContext(HeroToneContext);
  return { ...themeColors(scheme, design, overrides), ...tone };
}

/**
 * Corner radii and the thin line around cards, including values being tried
 * out in the design panel. Shared parts read these instead of the fixed
 * `Radius`, so the panel changes them live.
 */
export function useTokens() {
  const { overrides } = useAppearance();
  return designTokens(overrides, useTheme().border);
}
