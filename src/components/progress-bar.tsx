import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/**
 * A thin horizontal bar filled to `value` (0..1), in the button
 * colour or `color` (today's goal is orange, a course has its own).
 * `onHero`: in the colours of a block of colour (see HeroBlock).
 */
export function ProgressBar({ value, onHero, color }: { value: number; onHero?: boolean; color?: string }) {
  const theme = useTheme();
  const width = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` as const;
  return (
    <View style={[styles.track, { backgroundColor: onHero ? theme.heroChart : color ? theme.border : theme.backgroundSelected }]}>
      <View style={[styles.fill, { backgroundColor: color ?? (onHero ? theme.onHero : theme.tint), width }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});
