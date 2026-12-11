import { themeColors } from '@/constants/theme';
import { useAppearance } from '@/lib/appearance';

/**
 * The app's colours: light or dark as chosen in Settings (or as the device
 * is set), in light mode with the chosen background colour.
 */
export function useTheme() {
  const { scheme, pastel } = useAppearance();
  return themeColors(scheme, pastel);
}
