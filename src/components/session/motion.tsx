import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Duration, EASE_OUT } from '@/constants/motion';

/**
 * Small animations shared by the session screens, made with React Native's
 * built-in Animated API on the native driver. Timings come from
 * constants/motion.ts. With "reduce motion" switched on in the phone's
 * settings, nothing moves or bounces; fades stay, they explain a change.
 */

/** The app's ease-out curve for the built-in Animated API. */
export const easeOut = Easing.bezier(...EASE_OUT);

// The native driver runs an animation outside JavaScript on phones; the web
// has no native side, so it animates in JavaScript there.
export const useNativeDriver = Platform.OS !== 'web';

/**
 * Fades its content in while it swings in from the right in 3D. Give it a
 * `key` that changes with the page, so every new page appears this way.
 */
export function Appear({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: Duration.enter,
      easing: easeOut,
      useNativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);
  // A new page swings in from the right, turned away a little in depth, and
  // faces the learner as it lands (pages are frequent, so it stays short).
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 0 : 36, 0] });
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 0 : 8, 0] });
  const rotateY = progress.interpolate({ inputRange: [0, 1], outputRange: [reduced ? '0deg' : '-22deg', '0deg'] });
  return (
    <Animated.View
      style={[style, { opacity: progress, transform: [{ perspective: 900 }, { translateX }, { translateY }, { rotateY }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * A value to put into `transform: [{ scale }]` and a function that makes it
 * bounce once: the "pop" of a right answer.
 */
export function usePop(): { scale: Animated.Value; pop: () => void } {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  function pop() {
    if (reduced) return;
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.05, duration: 90, easing: easeOut, useNativeDriver }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver }),
    ]).start();
  }
  return { scale, pop };
}

/**
 * A value to put into `transform: [{ translateX }]` and a function that
 * shakes it left and right: the "no" of a wrong answer.
 */
export function useShake(): { offset: Animated.Value; shake: () => void } {
  const reduced = useReducedMotion();
  const [offset] = useState(() => new Animated.Value(0));
  function shake() {
    if (reduced) return;
    Animated.sequence(
      [8, -8, 6, -6, 0].map((toValue) =>
        Animated.timing(offset, { toValue, duration: 55, useNativeDriver }),
      ),
    ).start();
  }
  return { offset, shake };
}
