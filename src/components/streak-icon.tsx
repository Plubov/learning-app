import { StyleSheet, View } from 'react-native';
import Animated, { css, cubicBezier, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { AppIcon } from '@/components/app-icon';
import { EASE_OUT } from '@/constants/motion';
import { ICON_COLORS } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { StreakLook } from '@/lib/streak';

const FLAME = 'M24 4 C24 4 38 17 38 28 A14 14 0 0 1 10 28 C10 17 24 4 24 4 Z';
const easeOut = cubicBezier(...EASE_OUT);

/** The lit flame flickers: it sways and stretches a little, over and over. */
const flicker = css.keyframes({
  '0%': { transform: [{ perspective: 200 }, { rotateY: '-12deg' }, { scaleY: 1 }, { rotateZ: '-2deg' }] },
  '50%': { transform: [{ perspective: 200 }, { rotateY: '10deg' }, { scaleY: 1.07 }, { rotateZ: '2deg' }] },
  '100%': { transform: [{ perspective: 200 }, { rotateY: '-12deg' }, { scaleY: 1 }, { rotateZ: '-2deg' }] },
});

/** The glow behind a lit flame breathes. */
const glow = css.keyframes({
  '0%': { opacity: 0.18, transform: [{ scale: 0.9 }] },
  '50%': { opacity: 0.42, transform: [{ scale: 1.15 }] },
  '100%': { opacity: 0.18, transform: [{ scale: 0.9 }] },
});

/** The ice flame shimmers: a slow turn in depth. */
const shimmer = css.keyframes({
  '0%': { transform: [{ perspective: 200 }, { rotateY: '-18deg' }] },
  '100%': { transform: [{ perspective: 200 }, { rotateY: '18deg' }] },
});

/**
 * The streak flame, telling at a glance whether today is done:
 *   lit   full colour, flickering, with a warm glow behind it
 *   ice   an icy flame: a streak freeze holds the streak, today not done yet
 *   open  an empty dashed outline that lights up once today's goal is met
 * With "reduce motion" it stays still.
 */
export function StreakIcon({ look, size }: { look: StreakLook; size: number }) {
  const theme = useTheme();
  const reduced = useReducedMotion();

  if (look === 'open') {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path
          d={FLAME}
          fill="none"
          stroke={theme.textSecondary}
          strokeWidth={3}
          strokeDasharray="5 4"
          strokeLinejoin="round"
          opacity={0.8}
        />
      </Svg>
    );
  }

  if (look === 'ice') {
    return (
      <Animated.View
        style={
          !reduced && {
            animationName: shimmer,
            animationDuration: 2200,
            animationIterationCount: 'infinite',
            animationDirection: 'alternate',
            animationTimingFunction: 'ease-in-out',
          }
        }>
        <AppIcon name="streakIce" size={size} />
      </Animated.View>
    );
  }

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          { backgroundColor: ICON_COLORS.streak.vivid, borderRadius: size },
          !reduced && {
            animationName: glow,
            animationDuration: 1600,
            animationIterationCount: 'infinite',
            animationTimingFunction: easeOut,
          },
          reduced && { opacity: 0.3 },
        ]}
      />
      <Animated.View
        style={
          !reduced && {
            animationName: flicker,
            animationDuration: 1300,
            animationIterationCount: 'infinite',
            animationTimingFunction: 'ease-in-out',
          }
        }>
        <AppIcon name="streak" size={size} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // A soft warm disc behind the flame.
  glow: { position: 'absolute', top: '12%', left: '12%', right: '12%', bottom: '4%' },
});
