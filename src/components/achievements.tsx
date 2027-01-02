import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';
import Animated, { css, cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { RewardIcon } from '@/components/reward-icon';
import { RubyBurst } from '@/components/session/ruby-3d';
import { ProgressBar } from '@/components/progress-bar';
import { Confetti } from '@/components/session/confetti';
import { coinToss, hover3d, spinDrop, tumbleIn } from '@/components/session/flair';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { EASE_OUT } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Kind } from '@/lib/achievement-keys';
import { onUnlocked, type Achievement, type Unlocked } from '@/lib/achievements';
import { useT } from '@/lib/i18n';

const easeOut = cubicBezier(...EASE_OUT);
type Keyframes = ReturnType<typeof css.keyframes>;
/** How long one celebration stays (tapping closes it earlier). */
const SHOW_MS = 3800;

/** The name of an achievement, e.g. "100 words learned". */
export function useAchievementName(): (kind: Kind, target: number) => string {
  const { t } = useT();
  return (kind, target) => {
    if (kind === 'lessons' && target === 1) return t('achievement.lessons1');
    return t(`achievement.${kind}`, { n: target });
  };
}

/** The backdrop fades in. */
const fade = css.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
/** A ring of light spreads from the medal, twice. */
const ring = css.keyframes({
  '0%': { opacity: 0.7, transform: [{ scale: 0.6 }] },
  '100%': { opacity: 0, transform: [{ scale: 1.55 }] },
});
const fadeIn = css.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

/**
 * Celebrates newly unlocked achievements over every screen, one after the
 * other: the card tumbles in, the medal drops in spinning twice in 3D and
 * keeps floating, with rings of light and confetti, then the
 * reward. Listens to checkAchievements; mounted once in the app layout.
 * With "reduce motion", it only fades.
 */
export function AchievementOverlay() {
  const [queue, setQueue] = useState<Unlocked[]>([]);
  useEffect(() => onUnlocked((unlocked) => setQueue((current) => [...current, ...unlocked])), []);
  const current = queue[0];
  if (!current) return null;
  return (
    <Celebration
      // A new key for every achievement starts its animation again.
      key={current.key}
      achievement={current}
      onDone={() => setQueue((list) => list.slice(1))}
    />
  );
}

function Celebration({ achievement, onDone }: { achievement: Unlocked; onDone: () => void }) {
  const reduced = useReducedMotion();
  const theme = useTheme();
  const { t } = useT();
  const name = useAchievementName();
  useEffect(() => {
    Vibration.vibrate([0, 40, 60, 40, 60, 80]);
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  const play = (keyframes: Keyframes, duration: number, delay = 0, iterations = 1) => ({
    animationName: reduced ? fadeIn : keyframes,
    animationDuration: reduced ? 250 : duration,
    animationDelay: reduced ? 0 : delay,
    animationIterationCount: reduced ? 1 : iterations,
    animationTimingFunction: easeOut,
    animationFillMode: 'both' as const,
  });

  return (
    <Animated.View style={[styles.overlay, { animationName: fade, animationDuration: 200 }]}>
      <Pressable
        style={styles.fill}
        onPress={onDone}
        accessibilityRole="button"
        accessibilityLabel={`${t('achievement.unlocked')} ${name(achievement.kind, achievement.target)}`}>
        <Animated.View style={play(tumbleIn, 700)}>
          <ThemedView type="backgroundElement" style={styles.card}>
            <View style={styles.medal}>
              {!reduced && (
                <>
                  <Animated.View style={[styles.ring, { borderColor: theme.warm }, play(ring, 1100, 750, 2)]} />
                  <Animated.View style={[styles.ring, { borderColor: theme.tint }, play(ring, 1100, 1100, 2)]} />
                </>
              )}
              <Animated.View style={play(spinDrop, 1000, 200)}>
                <Animated.View
                  style={
                    !reduced && {
                      animationName: hover3d,
                      animationDuration: 1600,
                      animationDelay: 1200,
                      animationIterationCount: 'infinite',
                      animationDirection: 'alternate',
                      animationTimingFunction: 'ease-in-out',
                    }
                  }>
                  <RewardIcon name="challenge" size={112} />
                </Animated.View>
              </Animated.View>
            </View>
            <ThemedText type="smallBold" style={[styles.center, { color: theme.warm }]}>
              {t('achievement.unlocked')}
            </ThemedText>
            <ThemedText type="subtitle" style={styles.center}>
              {name(achievement.kind, achievement.target)}
            </ThemedText>
            <Animated.View style={[styles.reward, play(coinToss, 2700, 1100)]}>
              <View>
                <RewardIcon name="ruby" size={24} />
                <RubyBurst count={10} size={12} delay={1700} duration={950} scale={0.7} />
              </View>
              <ThemedText style={styles.rewardText}>{t('achievement.reward', { n: achievement.rubies })}</ThemedText>
            </Animated.View>
          </ThemedView>
        </Animated.View>
      </Pressable>
      <Confetti />
    </Animated.View>
  );
}

/**
 * Every achievement as a badge: unlocked ones in colour, the others pale
 * with their progress. On Stats.
 */
export function AchievementGrid({ achievements }: { achievements: Achievement[] }) {
  const theme = useTheme();
  const { t } = useT();
  const name = useAchievementName();
  const unlocked = achievements.filter((a) => a.unlockedAt !== null).length;
  // Unlocked first, then the closest to being reached.
  const sorted = [...achievements].sort((a, b) => {
    if ((a.unlockedAt === null) !== (b.unlockedAt === null)) return a.unlockedAt === null ? 1 : -1;
    return b.progress / b.target - a.progress / a.target;
  });
  return (
    <View style={styles.gridBlock}>
      <View style={styles.gridHead}>
        <ThemedText type="smallBold">{t('achievement.title')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('achievement.count', { n: unlocked, m: achievements.length })}
        </ThemedText>
      </View>
      <View style={styles.grid}>
        {sorted.map((a) => {
          const done = a.unlockedAt !== null;
          return (
            <ThemedView key={a.key} type="backgroundElement" style={[styles.badge, !done && styles.locked]}>
              {done ? <RewardIcon name="challenge" size={32} /> : <AppIcon name="starOutline" size={28} />}
              <ThemedText type="smallBold" style={styles.center} numberOfLines={2}>
                {name(a.kind, a.target)}
              </ThemedText>
              {done ? (
                <View style={styles.badgeReward}>
                  <RewardIcon name="ruby" size={14} />
                  <ThemedText type="small" themeColor="textSecondary">
                    {a.rubies}
                  </ThemedText>
                </View>
              ) : (
                <View style={styles.badgeProgress}>
                  <ProgressBar value={a.progress / a.target} />
                  <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                    {Math.min(a.progress, a.target)}/{a.target}
                  </ThemedText>
                </View>
              )}
              {!done && <View style={[styles.lockedTint, { backgroundColor: theme.background }]} />}
            </ThemedView>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  card: {
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Radius.sheet,
    minWidth: 280,
    maxWidth: 360,
  },
  medal: { width: 160, height: 160, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 140, height: 140, borderRadius: 70, borderWidth: 4 },
  center: { textAlign: 'center' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, marginTop: Spacing.one },
  rewardText: { fontSize: 20, lineHeight: 28, fontWeight: 600, fontVariant: ['tabular-nums'] },

  gridBlock: { gap: Spacing.two },
  gridHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  badge: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    gap: Spacing.one,
    padding: Spacing.two,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  locked: {},
  lockedTint: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.35 },
  badgeReward: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  badgeProgress: { alignSelf: 'stretch', gap: 2 },
});
