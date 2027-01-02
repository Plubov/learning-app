import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/**
 * A thin horizontal bar filled to `value` (0..1), black on a light track.
 * `onHero`: in the colours of a block of colour (see HeroBlock).
 */
export function ProgressBar({ value, onHero }: { value: number; onHero?: boolean }) {
  const theme = useTheme();
  const width = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` as const;
  return (
    <View style={[styles.track, { backgroundColor: onHero ? theme.heroChart : theme.backgroundSelected }]}>
      <View style={[styles.fill, { backgroundColor: onHero ? theme.onHero : theme.tint, width }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
});
