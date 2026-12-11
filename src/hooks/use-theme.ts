import { designTokens, themeColors } from '@/constants/theme';
import { useAppearance } from '@/lib/appearance';

/**
 * The app's colours: light or dark as chosen in Settings (or as the device
 * is set), in light mode with the chosen background colour, plus any
 * colours being tried out in the design panel (development only).
 */
export function useTheme() {
  const { scheme, pastel, darkTone, overrides } = useAppearance();
  return themeColors(scheme, pastel, overrides, darkTone);
}

/**
 * Corner radii and the card shadow, including values being tried out in the
 * design panel. Shared parts read these instead of the fixed `Radius` and
 * `CardShadow`, so the panel changes them live.
 */
export function useTokens() {
  const { overrides } = useAppearance();
  return designTokens(overrides);
}
