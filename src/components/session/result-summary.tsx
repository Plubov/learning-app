import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import ReAnimated, { css, cubicBezier, useReducedMotion } from 'react-native-reanimated';

import type { AppIconName } from '@/components/app-icon';
import { RewardIcon } from '@/components/reward-icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { hover3d, spinDrop, swingFromLeft, swingFromRight, tumbleIn } from '@/components/session/flair';
import { CountUp, useEnterStyle } from '@/components/session/rewards';
import { EASE_OUT } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import { useTokens } from '@/hooks/use-theme';

/** When each part comes in (ms after the screen appears): the medal drops in first. */
const MEDAL_MS = 950;
const TITLE_AT = 420;
const TEXT_AT = 540;
const STATS_AT = 700;
const STAT_STEP = 160;
/** The number cards come in from alternating sides; the middle of three tumbles up from below. */
const STAT_ENTRANCES = [swingFromLeft, tumbleIn, swingFromRight];

/** A number that has finished counting swells once. */
const landed = css.keyframes({
  '0%': { transform: [{ scale: 1 }] },
  '45%': { transform: [{ scale: 1.18 }] },
  '100%': { transform: [{ scale: 1 }] },
});

/**
 * The rewarding end of a session (lesson, practice, review, conversation):
 * a medal (everything right at the first try) or a star that drops in
 * spinning and then floats, turning a little; then the headline swings up,
 * and the number cards fly in one by one from the sides and count up. Shown inside a SessionLayout, with confetti over it.
 */
export function ResultSummary({
  perfect,
  title,
  text,
  stats,
  scale,
}: {
  /** Everything right at the first try: a trophy instead of the star. */
  perfect: boolean;
  title: string;
  text: string;
  /** The numbers below; `icon` is drawn in front of the value. */
  stats: { value: string; label: string; icon?: AppIconName }[];
  /** The pop animation of the trophy (usePop). */
  scale: Animated.Value;
}) {
  // Card shadow comes from ThemedView; the radius follows the design panel.
  const { radius } = useTokens();
  const reduced = useReducedMotion();
  const titleStyle = useEnterStyle(TITLE_AT);
  const textStyle = useEnterStyle(TEXT_AT);
  return (
    <View style={styles.result}>
      <ReAnimated.View
        style={
          !reduced && {
            animationName: spinDrop,
            animationDuration: MEDAL_MS,
            animationTimingFunction: easeOut,
            animationFillMode: 'both',
          }
        }>
        {/* Once it has landed, it keeps floating and turning, back and forth. */}
        <ReAnimated.View
          style={
            !reduced && {
              animationName: hover3d,
              animationDuration: 1800,
              animationDelay: MEDAL_MS,
              animationIterationCount: 'infinite',
              animationDirection: 'alternate',
              animationTimingFunction: 'ease-in-out',
            }
          }>
          <Animated.View style={{ transform: [{ scale }] }}>
            <RewardIcon name={perfect ? 'challenge' : 'star'} size={104} />
          </Animated.View>
        </ReAnimated.View>
      </ReAnimated.View>
      <ReAnimated.View style={titleStyle}>
        <ThemedText type="subtitle" style={styles.center}>
          {title}
        </ThemedText>
      </ReAnimated.View>
      <ReAnimated.View style={textStyle}>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {text}
        </ThemedText>
      </ReAnimated.View>
      <View style={styles.stats}>
        {stats.map((stat, index) => (
          <Stat
            key={stat.label}
            {...stat}
            delay={STATS_AT + index * STAT_STEP}
            entrance={STAT_ENTRANCES[stats.length === 3 ? index : index % 2 === 0 ? 0 : 2]}
            radius={radius.card}
          />
        ))}
      </View>
    </View>
  );
}

/** One number of the row: comes in at `delay`, counts up, and swells when it gets there. */
function Stat({
  value,
  label,
  icon,
  delay,
  entrance,
  radius,
}: {
  value: string;
  label: string;
  icon?: AppIconName;
  delay: number;
  entrance: typeof tumbleIn;
  radius: number;
}) {
  const reduced = useReducedMotion();
  const enter = useEnterStyle(delay, entrance, 650);
  const [counted, setCounted] = useState(false);
  return (
    <ReAnimated.View style={[styles.statCell, enter]}>
      <ThemedView type="backgroundElement" style={[styles.stat, { borderRadius: radius }]}>
        <ReAnimated.View
          style={[
            styles.statRow,
            counted &&
              !reduced && { animationName: landed, animationDuration: 300, animationTimingFunction: easeOut },
          ]}>
          {icon && <RewardIcon name={icon} size={22} />}
          <CountUp value={value} delay={delay + 300} style={styles.statValue} onDone={() => setCounted(true)} />
        </ReAnimated.View>
        <ThemedText type="small" themeColor="textSecondary">
          {label}
        </ThemedText>
      </ThemedView>
    </ReAnimated.View>
  );
}

const easeOut = cubicBezier(...EASE_OUT);

const styles = StyleSheet.create({
  result: { alignItems: 'center', gap: Spacing.three },
  center: { textAlign: 'center' },
  stats: { flexDirection: 'row', gap: Spacing.two, alignSelf: 'stretch' },
  statCell: { flex: 1 },
  stat: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.three,
    gap: Spacing.one,
  },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  statValue: { fontSize: 22, lineHeight: 30, fontWeight: 600 },
});
