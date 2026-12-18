import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { css, cubicBezier, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { ThemedText } from '@/components/themed-text';
import { EASE_OUT } from '@/constants/motion';
import { useAppearance } from '@/lib/appearance';
import { ICON_COLORS, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

/**
 * The small rewards of a session (see "Motion" and "Rewards" in
 * docs/DESIGN.md). They are Reanimated CSS animations: a keyframe sequence
 * that plays when the element appears, so a reward is shown by mounting a
 * new element (a new `key`). They never punish: a broken combo simply goes.
 * With "reduce motion", nothing moves or grows; the numbers are shown at once.
 */

const easeOut = cubicBezier(...EASE_OUT);

/** A quick, happy swell: a number or a badge that just went up. */
const swell = css.keyframes({
  '0%': { transform: [{ scale: 1 }] },
  '40%': { transform: [{ scale: 1.25 }] },
  '100%': { transform: [{ scale: 1 }] },
});

/** "+N" rising from the counter and fading away. */
const rise = css.keyframes({
  '0%': { opacity: 0, transform: [{ translateY: 4 }, { scale: 0.9 }] },
  '20%': { opacity: 1, transform: [{ translateY: -6 }, { scale: 1 }] },
  '100%': { opacity: 0, transform: [{ translateY: -26 }, { scale: 1 }] },
});

/** Coming in: fades in while rising a little and growing to full size. */
const enter = css.keyframes({
  '0%': { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.96 }] },
  '100%': { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
});

/** Coming in without movement (reduce motion): only the fade. */
const fadeIn = css.keyframes({ '0%': { opacity: 0 }, '100%': { opacity: 1 } });

/**
 * A style that makes an element come in after `delay` ms: one step of a
 * sequence (the end of a session: trophy, title, then the numbers one by one).
 */
export function useEnterStyle(delay: number) {
  const reduced = useReducedMotion();
  return {
    // CSS animations start after the first paint: until then it is hidden.
    opacity: 0,
    animationName: reduced ? fadeIn : enter,
    animationDuration: reduced ? 200 : 420,
    animationDelay: delay,
    animationTimingFunction: easeOut,
    animationFillMode: 'forwards' as const,
  };
}

/**
 * A number that counts up from 0 to `value` once it is shown (after
 * `delay` ms), with ease-out so it slows down at the end. Text like "3/4" or
 * "92%" counts its first number and keeps the rest. Counts in JavaScript:
 * it is shown once, at the end of a session, and only this text redraws.
 */
export function CountUp({
  value,
  delay = 0,
  duration = 700,
  style,
  onDone,
}: {
  value: string;
  delay?: number;
  duration?: number;
  style?: StyleProp<TextStyle>;
  /** Called when it reaches its value (for a pop of the number). */
  onDone?: () => void;
}) {
  const reduced = useReducedMotion();
  const match = /^([+]?)(\d+)(.*)$/.exec(value);
  const target = match ? Number(match[2]) : 0;
  const [shown, setShown] = useState(reduced || !match ? target : 0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (reduced || !match || target === 0) {
      done.current?.();
      return;
    }
    let frame = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const step = (now: number) => {
        if (!start) start = now;
        const t = Math.min(1, (now - start) / duration);
        // Ease-out cubic: fast at first, slowing down to the value.
        setShown(Math.round(target * (1 - (1 - t) ** 3)));
        if (t < 1) frame = requestAnimationFrame(step);
        else done.current?.();
      };
      frame = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    // Runs once per value; `match` is derived from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduced, delay, duration]);

  return (
    <ThemedText style={[style, styles.tabular]}>
      {match ? `${match[1]}${reduced || target === 0 ? target : shown}${match[3]}` : value}
    </ThemedText>
  );
}

/** A lucky answer: the points of one answer counted twice (decided by the database). */
export type Lucky = { id: number; amount: number };

/** "Lucky ×2": bursts in, stays a moment, fades. */
const burst = css.keyframes({
  '0%': { opacity: 0, transform: [{ scale: 0.5 }, { rotate: '-12deg' }] },
  '14%': { opacity: 1, transform: [{ scale: 1.2 }, { rotate: '4deg' }] },
  '24%': { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }] },
  '80%': { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }] },
  '100%': { opacity: 0, transform: [{ scale: 0.9 }, { rotate: '0deg' }] },
});

/** The same without movement (reduce motion). */
const burstFade = css.keyframes({
  '0%': { opacity: 0 },
  '14%': { opacity: 1 },
  '80%': { opacity: 1 },
  '100%': { opacity: 0 },
});

/**
 * The points earned so far in a session, with the ruby. When they go up,
 * the ruby swells and "+N" rises from it. A lucky answer (`lucky`, its
 * points counted twice) also bursts a gold "Lucky ×2" beside it, and its
 * "+N" is gold and larger.
 */
export function PointsBadge({ points, lucky = null }: { points: number; lucky?: Lucky | null }) {
  const reduced = useReducedMotion();
  const theme = useTheme();
  const { t } = useT();
  const { scheme } = useAppearance();
  const gold = scheme === 'dark' ? ICON_COLORS.daily.vivid : ICON_COLORS.challenge.deep;
  const [gain, setGain] = useState<{ id: number; amount: number; lucky: boolean } | null>(null);
  const previous = useRef(points);
  // The last lucky answer already shown with a gain.
  const shownLucky = useRef(0);
  useEffect(() => {
    const amount = points - previous.current;
    previous.current = points;
    if (amount <= 0) return;
    // A gain is lucky when a new lucky answer arrived with it.
    const isLucky = lucky !== null && lucky.id !== shownLucky.current;
    if (isLucky) shownLucky.current = lucky.id;
    setGain((last) => ({ id: (last?.id ?? 0) + 1, amount, lucky: isLucky }));
    // Only the points start a gain; `lucky` arrives with them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points]);
  const luckyGain = gain?.lucky === true;

  return (
    <View style={styles.badge}>
      {lucky && (
        <Animated.View
          key={`lucky-${lucky.id}`}
          pointerEvents="none"
          style={[
            styles.lucky,
            {
              opacity: 0,
              animationName: reduced ? burstFade : burst,
              animationDuration: 1800,
              animationTimingFunction: easeOut,
              animationFillMode: 'forwards',
            },
          ]}>
          <AppIcon name="star" size={22} />
          <ThemedText type="smallBold" style={{ color: gold }}>
            {t('session.lucky')}
          </ThemedText>
        </Animated.View>
      )}
      <Animated.View
        key={gain?.id ?? 0}
        style={
          gain && !reduced
            ? { animationName: swell, animationDuration: luckyGain ? 420 : 320, animationTimingFunction: easeOut }
            : undefined
        }>
        <AppIcon name="ruby" size={18} />
      </Animated.View>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.tabular}>
        {points}
      </ThemedText>
      {gain && (
        <Animated.View
          key={`gain-${gain.id}`}
          pointerEvents="none"
          style={[
            styles.floater,
            {
              opacity: 0,
              animationName: reduced ? fadeOutOnly : rise,
              animationDuration: reduced ? 600 : luckyGain ? 1100 : 750,
              animationTimingFunction: easeOut,
              animationFillMode: 'forwards',
            },
          ]}>
          <ThemedText
            type="smallBold"
            style={[{ color: luckyGain ? gold : theme.tint }, luckyGain && styles.luckyGain]}>
            +{gain.amount}
          </ThemedText>
        </Animated.View>
      )}
    </View>
  );
}

/** "+N" without movement (reduce motion): appears and fades. */
const fadeOutOnly = css.keyframes({ '0%': { opacity: 1 }, '100%': { opacity: 0 } });

/**
 * Answers right in a row, shown from 2 on. It swells each time it grows,
 * and looks a little stronger at 3, 5 and 10 in a row; when an answer is
 * wrong it only fades away (no "you lost it").
 */
export function ComboChip({ streak }: { streak: number }) {
  const reduced = useReducedMotion();
  const theme = useTheme();
  const { t } = useT();
  if (streak < 2) return null;
  const level = streak >= 10 ? 3 : streak >= 5 ? 2 : streak >= 3 ? 1 : 0;
  // Each level: a stronger look (plain → flame → soft pill → filled pill).
  const filled = level === 3;
  const pill = level >= 2;
  const color = filled ? theme.onTint : level >= 1 ? theme.warm : theme.tint;
  return (
    <Animated.View exiting={reduced ? undefined : FadeOut.duration(160)}>
      <Animated.View
        key={streak}
        style={[
          styles.combo,
          pill && styles.comboPill,
          // The soft pill: the warm colour see-through (as IconTile does).
          pill && { backgroundColor: filled ? theme.warm : `${theme.warm}2E` },
          !reduced && {
            animationName: swell,
            animationDuration: level > 0 && [3, 5, 10].includes(streak) ? 420 : 280,
            animationTimingFunction: easeOut,
          },
        ]}>
        {level >= 1 && <AppIcon name="streak" size={16} />}
        <ThemedText type="smallBold" style={[styles.tabular, { color }]}>
          {t('session.combo', { n: streak })}
        </ThemedText>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  badge: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  floater: { position: 'absolute', right: 0, bottom: '100%' },
  luckyGain: { fontSize: 18, lineHeight: 24 },
  // A fixed width, right-aligned: beside the badge, never wrapped.
  lucky: {
    position: 'absolute',
    right: '100%',
    width: 160,
    justifyContent: 'flex-end',
    marginRight: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  combo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  comboPill: { paddingHorizontal: Spacing.two, paddingVertical: 2, borderRadius: 999 },
});
