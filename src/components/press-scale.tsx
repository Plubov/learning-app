import { useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { Duration, EASE_OUT, Press } from '@/constants/motion';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  /** Style of the moving part: background, border, padding, size. */
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  children?: ReactNode | ((state: { pressed: boolean }) => ReactNode);
  /** For small round controls: shrinks a little more. */
  small?: boolean;
};

const EASE = cubicBezier(...EASE_OUT);
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Anything tappable: shrinks and dims slightly the moment the finger goes
 * down and springs back when it lifts, the same everywhere in the app.
 * The change runs as a Reanimated CSS transition on the UI thread, so it
 * stays smooth when the app is busy. With "reduce motion" on, it only dims.
 */
export function PressScale({ style, children, small, onPressIn, onPressOut, disabled, ...rest }: Props) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const down = pressed && !disabled;
  const scale = down && !reduced ? (small ? Press.smallScale : Press.scale) : 1;
  // The caller's own opacity (a disabled look) and transform (a position)
  // are kept; pressing multiplies and adds to them.
  const own = StyleSheet.flatten(typeof style === 'function' ? style({ pressed: down }) : style) ?? {};
  const baseOpacity = typeof own.opacity === 'number' ? own.opacity : 1;
  const ownTransform = Array.isArray(own.transform) ? own.transform : [];

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      // A finger drifting a little does not cancel the press.
      pressRetentionOffset={{ top: 20, bottom: 20, left: 20, right: 20 }}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[
        own,
        {
          opacity: down ? baseOpacity * Press.opacity : baseOpacity,
          transform: [...ownTransform, { scale }],
          transitionProperty: ['transform', 'opacity'],
          transitionDuration: down ? Duration.press : Duration.release,
          transitionTimingFunction: EASE,
        },
      ]}>
      {typeof children === 'function' ? children({ pressed: down }) : children}
    </AnimatedPressable>
  );
}
