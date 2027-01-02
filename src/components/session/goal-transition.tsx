import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';
import Animated, { css, cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { RewardIcon } from '@/components/reward-icon';
import { fadeIn, flipUp, scoreFlip, spinDrop } from '@/components/session/flair';
import { ThemedText } from '@/components/themed-text';
import { EASE_IN_OUT, EASE_OUT } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { loadGoalStatus } from '@/lib/daily-goal';
import { useT } from '@/lib/i18n';

/** How long the page stays before it flies out by itself (tap to go on sooner). */
const SHOW_MS = 2600;
const OUT_MS = 420;

/** The whole page swings in from the right like a turned page. */
const pageIn = css.keyframes({
  '0%': { opacity: 0, transform: [{ perspective: 900 }, { translateX: 260 }, { rotateY: '-70deg' }, { scale: 0.85 }] },
  '70%': { opacity: 1, transform: [{ perspective: 900 }, { translateX: -8 }, { rotateY: '6deg' }, { scale: 1.01 }] },
  '100%': { opacity: 1, transform: [{ perspective: 900 }, { translateX: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
});

/** …and flies out to the left, turning away, to make room for what comes next. */
const pageOut = css.keyframes({
  '0%': { opacity: 1, transform: [{ perspective: 900 }, { translateX: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
  '100%': { opacity: 0, transform: [{ perspective: 900 }, { translateX: -320 }, { rotateY: '75deg' }, { scale: 0.8 }] },
});

const fadeOut = css.keyframes({ '0%': { opacity: 1 }, '100%': { opacity: 0 } });

/**
 * The daily goal, celebrated as a page of its own between the last exercise
 * of a session and its result (never in the middle of one, so reaching the
 * goal does not tell the learner to stop): the page swings in, the flame
 * drops in spinning, the streak turns over like a scoreboard card, and the
 * page flies out again. Tapping goes on at once. With "reduce motion" it
 * fades in and out.
 */
export function GoalTransition({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion();
  const theme = useTheme();
  const { t } = useT();
  const [streak, setStreak] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let active = true;
    Vibration.vibrate([0, 60, 80, 60]);
    loadGoalStatus().then(
      (status) => active && setStreak(status.streak),
      () => undefined, // without the streak the page still celebrates the goal
    );
    const timer = setTimeout(() => setLeaving(true), SHOW_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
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
      key={leaving ? 'out' : 'in'}
      style={[
        styles.page,
        { backgroundColor: theme.background },
        leaving
          ? {
              animationName: reduced ? fadeOut : pageOut,
              animationDuration: reduced ? 200 : OUT_MS,
              animationTimingFunction: easeInOut,
              animationFillMode: 'forwards',
            }
          : { ...play(pageIn, 520), opacity: 0 },
      ]}>
      <Pressable
        style={styles.fill}
        onPress={() => setLeaving(true)}
        accessibilityRole="button"
        accessibilityLabel={t('goal.close', { title: t('goal.reached') })}>
        <Animated.View style={play(spinDrop, 900, 250)}>
          <RewardIcon name="streak" size={120} />
        </Animated.View>
        <Animated.View style={play(flipUp, 520, 650)}>
          <ThemedText type="title" style={styles.center}>
            {t('goal.reached')}
          </ThemedText>
        </Animated.View>
        <View style={styles.streakRow}>
          {streak !== null && (
            <Animated.View style={{ opacity: 1, ...(reduced ? {} : { animationName: scoreFlip, animationDuration: 500, animationDelay: 900, animationTimingFunction: easeOut }) }}>
              <ThemedText style={[styles.center, styles.streak, { color: theme.warm }]}>
                {t('goal.streak', { n: streak })}
              </ThemedText>
            </Animated.View>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const easeOut = cubicBezier(...EASE_OUT);
const easeInOut = cubicBezier(...EASE_IN_OUT);

const styles = StyleSheet.create({
  // A page of its own over the whole session screen.
  page: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four, gap: Spacing.three },
  center: { textAlign: 'center' },
  streakRow: { minHeight: 32 },
  streak: { fontSize: 20, lineHeight: 28, fontWeight: 600 },
});
