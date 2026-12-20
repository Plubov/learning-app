import { router } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Ruby3D } from '@/components/session/ruby-3d';
import { StreakIcon } from '@/components/streak-icon';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { TrendChart } from '@/components/trend-chart';
import { UnfoldCard } from '@/components/unfold-card';
import { Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { loadGoalStatus } from '@/lib/daily-goal';
import { useT } from '@/lib/i18n';
import { goalProgress } from '@/lib/streak';

/**
 * Today's goal as a slim bar, shown at the top of every tab. Either goal
 * (rubies or reviews) keeps the streak, so the bar fills with whichever is
 * further along. Tapping it unfolds the rubies of the last 7 days as a
 * line, with the daily goal as a dashed line and a link to the statistics.
 * Reloads each time its tab comes into view, e.g. after a review session.
 */
export function GoalBar() {
  const theme = useTheme();
  const { t } = useT();
  const load = useCallback(
    () =>
      loadGoalStatus().then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    [],
  );
  const { data: goal } = useFocusQuery(load);
  if (!goal) return null;

  const progress = Math.max(
    goalProgress(goal.todayPoints, goal.pointsGoal),
    goalProgress(goal.todayReviews, goal.goal),
  );
  const weekPoints = goal.week.points.reduce((sum, n) => sum + n, 0);
  return (
    <UnfoldCard
      hint={t('trend.hint')}
      style={[styles.bar, { backgroundColor: goal.metToday ? theme.successSoft : theme.tintSoft }]}
      header={
        <View style={styles.headerBody}>
          <View style={styles.row}>
            <AppIcon name="goal" size={20} />
            <View style={[styles.row, styles.grow]}>
              <Ruby3D size={16} playKey={goal.todayPoints} />
              <ThemedText type="smallBold" numberOfLines={1}>
                {t('home.today.points', { done: goal.todayPoints, goal: goal.pointsGoal })}
              </ThemedText>
              <AppIcon name="cards" size={16} />
              <ThemedText type="smallBold" numberOfLines={1} style={styles.shrink}>
                {t('home.today.reviews', { done: goal.todayReviews, goal: goal.goal })}
              </ThemedText>
            </View>
            {goal.metToday && (
              <ThemedText type="smallBold" style={{ color: theme.success }}>
                ✓
              </ThemedText>
            )}
          </View>
          <ProgressBar value={progress} kind="goal" />
        </View>
      }>
      <View style={styles.row}>
        <AppIcon name="ruby" size={16} />
        <ThemedText type="small" themeColor="textSecondary">
          {t('trend.points', { n: weekPoints })}
        </ThemedText>
        {goal.streak > 0 && (
          <>
            <StreakIcon look={goal.look} size={22} />
            <ThemedText type="small" themeColor="textSecondary">
              {goal.mode === 'weekly' ? t('streak.weeks', { n: goal.streak }) : t('goal.streak', { n: goal.streak })}
            </ThemedText>
          </>
        )}
      </View>
      <TrendChart
        values={goal.week.points}
        days={goal.week.days}
        goal={goal.pointsGoal}
        format={(n) => String(n)}
        height={96}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {t('home.today.hint')}
      </ThemedText>
      <Pressable
        onPress={() => router.navigate('/stats')}
        accessibilityRole="link"
        hitSlop={Spacing.two}
        style={styles.link}>
        <ThemedText type="smallBold" style={{ color: theme.tint }}>
          {t('trend.allStats')} ›
        </ThemedText>
      </Pressable>
    </UnfoldCard>
  );
}

const styles = StyleSheet.create({
  bar: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  headerBody: { gap: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  link: { alignSelf: 'flex-end' },
});
