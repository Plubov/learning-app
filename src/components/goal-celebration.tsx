import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';
import Animated, { css, cubicBezier, useReducedMotion } from 'react-native-reanimated';

import type { AppIconName } from '@/components/app-icon';
import { RewardIcon } from '@/components/reward-icon';
import { fadeIn, flipUp, flyAway, hover3d, spinDrop, tumbleIn } from '@/components/session/flair';
import { RubyBurst } from '@/components/session/ruby-3d';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { EASE_IN_OUT, EASE_OUT } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import { useT } from '@/lib/i18n';

/** How long the message stays before it flies away by itself. */
const SHOW_MS = 2600;
const OUT_MS = 380;

const fadeOut = css.keyframes({ '0%': { opacity: 1 }, '100%': { opacity: 0 } });
const easeOut = cubicBezier(...EASE_OUT);
const easeInOut = cubicBezier(...EASE_IN_OUT);

type Props = {
  /** The streak including today; null while it is still loading. */
  streak: number | null;
  onDone: () => void;
  /** Other celebrations (focus timer, challenge rewards): their own icon and texts instead of the daily goal's. */
  icon?: AppIconName;
  title?: string;
  detail?: string;
};

/**
 * A reward over the screen (a collected challenge, the focus timer), in 3D:
 * the card tumbles in end over end, the icon drops in spinning and then
 * floats and turns; a ruby reward bursts into small spinning rubies, and
 * the title swings up. Then the card tips back and
 * flies away. Tapping closes it early. With "reduce motion" it fades.
 */
export function GoalCelebration({ streak, onDone, icon = 'streak', title, detail }: Props) {
  const { t } = useT();
  const reduced = useReducedMotion();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // Two short pulses on Android and in browsers that support it; iOS
    // ignores the pattern and vibrates once.
    Vibration.vibrate([0, 60, 80, 60]);
    const timer = setTimeout(() => setLeaving(true), SHOW_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onDone, reduced ? 200 : OUT_MS);
    return () => clearTimeout(timer);
  }, [leaving, onDone, reduced]);

  const play = (keyframes: typeof spinDrop, duration: number, delay = 0) => ({
    opacity: 0,
    animationName: reduced ? fadeIn : keyframes,
    animationDuration: reduced ? 200 : duration,
    animationDelay: reduced ? 0 : delay,
    animationTimingFunction: easeOut,
    animationFillMode: 'forwards' as const,
  });

  return (
    <Animated.View
      style={[
        styles.overlay,
        leaving
          ? { animationName: fadeOut, animationDuration: reduced ? 200 : OUT_MS, animationFillMode: 'forwards' }
          : play(fadeIn, 200),
      ]}>
      <Pressable
        style={styles.fill}
        onPress={() => setLeaving(true)}
        accessibilityRole="button"
        accessibilityLabel={t('goal.close', { title: title ?? t('goal.reached') })}>
        <Animated.View
          key={leaving ? 'out' : 'in'}
          style={
            leaving
              ? {
                  animationName: reduced ? fadeOut : flyAway,
                  animationDuration: reduced ? 200 : OUT_MS,
                  animationTimingFunction: easeInOut,
                  animationFillMode: 'forwards',
                }
              : play(tumbleIn, 650)
          }>
          <ThemedView type="backgroundElement" style={styles.box}>
            <View style={styles.iconBox}>
              <Animated.View style={play(spinDrop, 900, 250)}>
                <Animated.View
                  style={
                    !reduced && {
                      animationName: hover3d,
                      animationDuration: 1400,
                      animationDelay: 1150,
                      animationIterationCount: 'infinite',
                      animationDirection: 'alternate',
                      animationTimingFunction: 'ease-in-out',
                    }
                  }>
                  <RewardIcon name={icon} size={88} />
                </Animated.View>
              </Animated.View>
              {icon === 'ruby' && (
                <>
                  <RubyBurst count={12} size={24} delay={700} duration={1100} scale={1.4} />
                  <RubyBurst count={6} size={16} delay={950} duration={950} scale={0.8} />
                </>
              )}
            </View>
            <Animated.View style={play(flipUp, 600, 800)}>
              <ThemedText type="subtitle" style={styles.center}>
                {title ?? t('goal.reached')}
              </ThemedText>
            </Animated.View>
            <ThemedText style={styles.center} themeColor="textSecondary">
              {detail ?? (streak === null ? ' ' : t('goal.streak', { n: streak }))}
            </ThemedText>
          </ThemedView>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Covers the whole screen above everything else.
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  box: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.five,
    borderRadius: Spacing.four,
    overflow: 'visible',
  },
  iconBox: { alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
