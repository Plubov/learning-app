import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { css, cubicBezier, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { RewardIcon } from '@/components/reward-icon';
import { coinToss, flipUp, gainFly, milestoneSpin, rubyFlip, rubySpin, scoreFlip } from '@/components/session/flair';
import { RubyBurst } from '@/components/session/ruby-3d';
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

type Keyframes = ReturnType<typeof css.keyframes>;

/** Coming in without movement (reduce motion): only the fade. */
const fadeIn = css.keyframes({ '0%': { opacity: 0 }, '100%': { opacity: 1 } });

/**
 * A style that makes an element come in after `delay` ms: one step of a
 * sequence (the end of a session: trophy, title, then the numbers one by one).
 */
export function useEnterStyle(delay: number, keyframes: Keyframes = flipUp, duration = 560) {
  const reduced = useReducedMotion();
  return {
    // CSS animations start after the first paint: until then it is hidden.
    opacity: 0,
    animationName: reduced ? fadeIn : keyframes,
    animationDuration: reduced ? 200 : duration,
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

/** The same without movement (reduce motion). */
const burstFade = css.keyframes({
  '0%': { opacity: 0 },
  '14%': { opacity: 1 },
  '80%': { opacity: 1 },
  '100%': { opacity: 0 },
});

/**
 * The points earned so far in a session, with the ruby. When they go up,
 * the ruby jumps and spins and "+N" flips up out of it and tumbles away.
 * A lucky answer (`lucky`, its points counted twice) also tosses in a gold
 * "Lucky ×2" beside it like a spinning coin, and its "+N" is gold and larger.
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
              animationName: reduced ? burstFade : coinToss,
              animationDuration: 2000,
              animationTimingFunction: easeOut,
              animationFillMode: 'forwards',
            },
          ]}>
          <RewardIcon name="star" size={22} />
          <ThemedText type="smallBold" style={{ color: gold }}>
            {t('session.lucky')}
          </ThemedText>
        </Animated.View>
      )}
      <View>
        <Animated.View
          key={gain?.id ?? 0}
          style={
            gain && !reduced
              ? {
                  animationName: luckyGain ? rubyFlip : rubySpin,
                  animationDuration: luckyGain ? 900 : 480,
                  animationTimingFunction: easeOut,
                }
              : undefined
          }>
          <RewardIcon name="ruby" size={18} />
        </Animated.View>
        {/* Small rubies spray out of it: a few for every gain, a shower for a lucky one. */}
        {gain && (
          <RubyBurst
            key={`burst-${gain.id}`}
            count={luckyGain ? 12 : 5}
            size={luckyGain ? 9 : 7}
            duration={luckyGain ? 900 : 560}
            scale={luckyGain ? 0.6 : 0.32}
          />
        )}
      </View>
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
              animationName: reduced ? fadeOutOnly : gainFly,
              animationDuration: reduced ? 600 : luckyGain ? 1300 : 950,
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
 * Answers right in a row, shown from 2 on. It turns over like a scoreboard
 * card each time it grows, spins and jumps at 3, 5 and 10 in a row, and
 * looks a little stronger at each of those; when an answer is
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
          !reduced &&
            (level > 0 && [3, 5, 10].includes(streak)
              ? { animationName: milestoneSpin, animationDuration: 650, animationTimingFunction: easeOut }
              : { animationName: scoreFlip, animationDuration: 340, animationTimingFunction: easeOut }),
        ]}>
        {level >= 1 && <RewardIcon name="streak" size={16} />}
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
