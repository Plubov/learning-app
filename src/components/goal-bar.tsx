import { router } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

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
 * (points or reviews) keeps the streak, so the bar fills with whichever is
 * further along. Tapping it unfolds the points of the last 7 days as a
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
            <ThemedText type="smallBold" numberOfLines={1} style={styles.grow}>
              🎯 {t('home.today.points', { done: goal.todayPoints, goal: goal.pointsGoal })}
              {'  ·  '}
              {t('home.today.reviews', { done: goal.todayReviews, goal: goal.goal })}
            </ThemedText>
            {goal.metToday && (
              <ThemedText type="smallBold" style={{ color: theme.success }}>
                ✓
              </ThemedText>
            )}
          </View>
          <ProgressBar value={progress} />
        </View>
      }>
      <ThemedText type="small" themeColor="textSecondary">
        {t('trend.points', { n: weekPoints })}
        {goal.streak > 0 ? `  ·  🔥 ${t('goal.streak', { n: goal.streak })}` : ''}
      </ThemedText>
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
  link: { alignSelf: 'flex-end' },
});
