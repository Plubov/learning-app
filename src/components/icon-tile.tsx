import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  /** An emoji, a letter or a short sign such as ✓. */
  label: string;
  /** Background colour; a soft one, e.g. tintSoft or successSoft. */
  background?: ThemeColor;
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
export function IconTile({ label, background = 'tintSoft', color = 'tint', size = 36, round }: Props) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: round ? size / 2 : Math.round(size / 4),
          backgroundColor: theme[background],
        },
      ]}>
      <ThemedText style={[styles.label, { color: theme[color], fontSize: size * 0.45, lineHeight: size * 0.62 }]}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: 600, textAlign: 'center' },
});
