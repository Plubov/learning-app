import { designTokens, themeColors } from '@/constants/theme';
import { useAppearance } from '@/lib/appearance';

/**
 * The app's colours: light or dark as chosen in Settings (or as the device
 * is set) in the chosen design, plus any colours being tried out in the
 * design panel (development only).
 */
export function useTheme() {
  const { scheme, design, overrides } = useAppearance();
  return themeColors(scheme, design, overrides);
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
