import { StyleSheet, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/app-icon';
import { ThemedText } from '@/components/themed-text';
import { ICON_TONES, type IconTone, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppearance } from '@/lib/appearance';

type Props = {
  /** A letter or a short sign such as ✓ (or an emoji where no icon fits). */
  label?: string;
  /** One of the app's icons, drawn instead of a label. */
  icon?: AppIconName;
  /** Background colour. Without it, an icon has the colour of what it stands for. */
  background?: ThemeColor;
  /** Colour of the icon, letter or sign (emoji keep their own colours). */
  color?: ThemeColor;
  size?: number;
  /** Round instead of a rounded square. */
  round?: boolean;
};

/** What an icon stands for decides its colour (the same everywhere in the app). */
const TONES: Partial<Record<AppIconName, IconTone>> = {
  ruby: 'pink',
  streak: 'orange',
  gym: 'orange',
  cards: 'violet',
  review: 'violet',
  lesson: 'blue',
  stats: 'blue',
  homework: 'blue',
  challenge: 'yellow',
  star: 'yellow',
  material: 'yellow',
  daily: 'yellow',
  chat: 'pink',
};

/** The soft fill and the icon colour for an icon: green where nothing else is said. */
export function useIconTone(icon: AppIconName): readonly [fill: string, ink: string] {
  const { scheme } = useAppearance();
  return ICON_TONES[TONES[icon] ?? 'green'][scheme];
}

/**
 * The small coloured square in front of a list row or an answer, as in the
 * design template: a soft background with an icon or letter in the middle.
 */
export function IconTile({ label, icon, background, color, size = 36, round }: Props) {
  const theme = useTheme();
  const tone = useIconTone(icon ?? 'goal');
  const fill = background ? theme[background] : tone[0];
  const ink = color ? theme[color] : background ? theme.text : tone[1];
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: round ? size / 2 : Math.round(size / 3.5),
          backgroundColor: fill,
        },
      ]}>
      {icon ? (
        <AppIcon name={icon} size={Math.round(size * 0.55)} color={ink} />
      ) : (
        <ThemedText
          style={[styles.label, { color: ink, fontSize: size * 0.45, lineHeight: size * 0.62 }]}>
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
