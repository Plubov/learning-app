import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/**
 * Two overlapping see-through circles in the top left corner, the
 * signature shape of the design template. Purely decorative: it sits behind
 * the content and ignores touches.
 */
export function CornerCircles() {
  const theme = useTheme();
  return (
    <View pointerEvents="none" style={styles.box}>
      <View style={[styles.circle, styles.first, { backgroundColor: theme.hero }]} />
      <View style={[styles.circle, styles.second, { backgroundColor: theme.hero }]} />
    </View>
  );
}

const SIZE = 170;

const styles = StyleSheet.create({
  box: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  circle: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, opacity: 0.25 },
  first: { left: -85, top: -100 },
  second: { left: -10, top: -112 },
});
