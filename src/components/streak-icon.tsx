import Animated, { css, useReducedMotion } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import type { StreakLook } from '@/lib/streak';

/** The lit flame flickers: it sways and stretches a little, over and over. */
const flicker = css.keyframes({
  '0%': { transform: [{ scaleY: 1 }, { rotateZ: '-3deg' }] },
  '50%': { transform: [{ scaleY: 1.07 }, { rotateZ: '3deg' }] },
  '100%': { transform: [{ scaleY: 1 }, { rotateZ: '-3deg' }] },
});

/**
 * The streak flame, telling at a glance whether today is done:
 *   lit   filled and flickering
 *   ice   a snowflake: a streak freeze holds the streak, today not done yet
 *   open  an outline that fills once today's goal is met
 * With "reduce motion" it stays still.
 */
export function StreakIcon({ look, size, color }: { look: StreakLook; size: number; color?: string }) {
  const reduced = useReducedMotion();
  if (look !== 'lit') return <AppIcon name={look === 'ice' ? 'freeze' : 'streak'} size={size} color={color} />;
  return (
    <Animated.View
      style={
        !reduced && {
          animationName: flicker,
          animationDuration: 1300,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'ease-in-out',
        }
      }>
      <AppIcon name="streakLit" size={size} color={color} />
    </Animated.View>
  );
}
