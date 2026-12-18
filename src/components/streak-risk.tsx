import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { css, useReducedMotion } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { PressScale } from '@/components/press-scale';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

/** The flame flickers: a slow sway and swell, over and over. */
const flicker = css.keyframes({
  '0%': { transform: [{ rotate: '-5deg' }, { scale: 1 }] },
  '50%': { transform: [{ rotate: '4deg' }, { scale: 1.12 }] },
  '100%': { transform: [{ rotate: '-5deg' }, { scale: 1 }] },
});

/**
 * Shown on Home while the streak is still running but today's goal is not
 * met yet: the streak ends at midnight unless the learner practises (or a
 * streak freeze saves it). A weekly streak shows it when every day left in
 * the week is needed. Says how much is left and how long; tapping it
 * starts the daily session.
 */
export function StreakRisk({
  streak,
  pointsLeft,
  freezes,
  daysNeeded,
  now = new Date(),
}: {
  streak: number;
  /** Rubies still needed today. */
  pointsLeft: number;
  /** Streak freezes held: one would save the streak. */
  freezes: number;
  /** Weekly streak: days with the goal still needed this week (undefined: daily streak). */
  daysNeeded?: number;
  now?: Date;
}) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const { t } = useT();
  const router = useRouter();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const hours = Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 3_600_000));
  return (
    <PressScale
      onPress={() => router.push('/daily')}
      accessibilityRole="button"
      style={[styles.banner, { backgroundColor: `${theme.warm}24`, borderColor: `${theme.warm}55` }]}>
      <Animated.View
        style={
          reduced
            ? undefined
            : {
                animationName: flicker,
                animationDuration: 1600,
                animationIterationCount: 'infinite',
                animationTimingFunction: 'ease-in-out',
              }
        }>
        <AppIcon name="streak" size={36} />
      </Animated.View>
      <View style={styles.text}>
        <ThemedText style={[styles.title, { color: theme.warm }]}>
          {t('streak.risk.title', { n: streak })}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('streak.risk.left', { p: pointsLeft, h: hours })}
          {freezes > 0 ? ` · ${t('streak.risk.freeze')}` : ''}
        </ThemedText>
      </View>
      <ThemedText style={[styles.go, { color: theme.warm }]}>▶</ThemedText>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, lineHeight: 22, fontWeight: 700 },
  go: { fontSize: 16 },
});
