import { StyleSheet, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/app-icon';
import { ThemedText } from '@/components/themed-text';
import { ICON_COLORS, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  /** A letter or a short sign such as ✓ (or an emoji where no icon fits). */
  label?: string;
  /** One of the app's icons, drawn instead of a label. */
  icon?: AppIconName;
  /**
   * Background colour; a soft one, e.g. tintSoft or successSoft. 'icon'
   * takes a see-through shade of the icon's own colour (a blue tile for a
   * lesson, a sage one for the timer), the same in light and dark mode.
   */
  background?: ThemeColor | 'icon';
  /** Colour of a letter or sign (emoji keep their own colours). */
  color?: ThemeColor;
  size?: number;
  /** Round instead of a rounded square. */
  round?: boolean;
};

/**
 * The small coloured square in front of a list row or an answer, as in the
 * design template: a soft background with an icon or letter in the middle.
 */
export function IconTile({ label, icon, background = 'tintSoft', color = 'tint', size = 36, round }: Props) {
  const theme = useTheme();
  // 2E = 18 % opacity.
  const tileColor =
    background !== 'icon' ? theme[background] : icon ? `${ICON_COLORS[icon].vivid}2E` : theme.tintSoft;
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: round ? size / 2 : Math.round(size / 4),
          backgroundColor: tileColor,
        },
      ]}>
      {icon ? (
        <AppIcon name={icon} size={Math.round(size * 0.7)} />
      ) : (
        <ThemedText
          style={[styles.label, { color: theme[color], fontSize: size * 0.45, lineHeight: size * 0.62 }]}>
          {label}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: 600, textAlign: 'center' },
});
