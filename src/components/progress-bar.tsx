import { StyleSheet, View } from 'react-native';

import { GoalColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A horizontal bar filled to `value` (0..1): thin and green, or with
 * `kind="goal"` thicker and orange (today's goal at the top of the tabs).
 */
export function ProgressBar({ value, kind = 'plain' }: { value: number; kind?: 'plain' | 'goal' }) {
  const theme = useTheme();
  const width = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` as const;
  const goal = kind === 'goal';
  return (
    <View style={[styles.track, goal && styles.goalTrack, { backgroundColor: theme.backgroundSelected }]}>
      <View style={[styles.fill, { backgroundColor: goal ? GoalColor : theme.tint, width }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  goalTrack: { height: 10, borderRadius: 5 },
  fill: { height: '100%', borderRadius: 5 },
});
