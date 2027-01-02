import { StyleSheet, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { RewardIcon } from '@/components/reward-icon';
import { BURST_DIRECTIONS, rubyBursts, rubyFlip } from '@/components/session/flair';
import { EASE_OUT } from '@/constants/motion';

const easeOut = cubicBezier(...EASE_OUT);

/**
 * Small rubies bursting out of the middle of their parent, spinning in 3D
 * (see rubyBursts). Put it in a box with `position: 'relative'`; it takes
 * no room and catches no taps. Plays once when mounted: give it a new `key`
 * to play again. Nothing with "reduce motion".
 */
export function RubyBurst({
  count = 8,
  size = 14,
  delay = 0,
  duration = 900,
  scale = 1,
}: {
  count?: number;
  size?: number;
  delay?: number;
  duration?: number;
  /** How far they fly, as a share of the normal distance (about 100 points). */
  scale?: number;
}) {
  const reduced = useReducedMotion();
  if (reduced) return null;
  // Spread evenly over the directions that exist.
  const step = BURST_DIRECTIONS / count;
  return (
    // The scale shrinks the whole flight (distance and pieces); the pieces
    // are drawn larger to keep their size.
    <View pointerEvents="none" style={[styles.center, { transform: [{ scale }] }]}>
      {Array.from({ length: count }, (_, i) => (
        <Animated.View
          key={i}
          style={[
            styles.piece,
            {
              opacity: 0,
              animationName: rubyBursts[Math.floor(i * step) % BURST_DIRECTIONS],
              animationDuration: duration + (i % 3) * 120,
              animationDelay: delay + (i % 2) * 40,
              animationTimingFunction: easeOut,
              animationFillMode: 'forwards',
            },
          ]}>
          <RewardIcon name="ruby" size={Math.round(size / scale)} />
        </Animated.View>
      ))}
    </View>
  );
}

/**
 * The ruby icon that flips over twice in 3D when it appears and whenever
 * `playKey` changes (a total that went up). Still with "reduce motion".
 */
export function Ruby3D({ size, playKey = 0, delay = 0 }: { size: number; playKey?: number | string; delay?: number }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      key={playKey}
      style={
        reduced
          ? undefined
          : { animationName: rubyFlip, animationDuration: 900, animationDelay: delay, animationTimingFunction: easeOut }
      }>
      <RewardIcon name="ruby" size={size} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // A point in the middle of the parent, from which the pieces fly.
  center: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  piece: { position: 'absolute' },
});
