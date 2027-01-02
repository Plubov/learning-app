import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { IconTile } from '@/components/icon-tile';
import { ProgressBar } from '@/components/progress-bar';
import { StreakIcon } from '@/components/streak-icon';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { TrendChart } from '@/components/trend-chart';
import { UnfoldCard } from '@/components/unfold-card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GoalStatus } from '@/lib/daily-goal';
import { useT } from '@/lib/i18n';
import { goalProgress } from '@/lib/streak';

/**
 * Today's goal as a row on Home. Either goal (rubies or reviews) keeps the
 * streak, so the bar fills with whichever is further along. Tapping it
 * unfolds the rubies of the last 7 days as a line, with the daily goal as a
 * dashed line and a link to the statistics.
 */
export function GoalRow({ goal }: { goal: GoalStatus }) {
  const theme = useTheme();
  const { t } = useT();
  const progress = Math.max(
    goalProgress(goal.todayPoints, goal.pointsGoal),
    goalProgress(goal.todayReviews, goal.goal),
  );
  const weekPoints = goal.week.points.reduce((sum, n) => sum + n, 0);
  return (
    <UnfoldCard
      hint={t('trend.hint')}
      header={
        <View style={styles.withIcon}>
          <IconTile icon="goal" size={40} />
          <View style={styles.head}>
          <View style={[styles.row, styles.spread]}>
            <View style={styles.row}>
              <ThemedText style={styles.title}>{t('home.goalRow')}</ThemedText>
              {goal.metToday && <AppIcon name="check" size={18} color={theme.success} />}
            </View>
            <ThemedText style={styles.count}>
              {goal.todayPoints} / {goal.pointsGoal}
            </ThemedText>
          </View>
          <ProgressBar value={progress} color={theme.goal} />
          <ThemedText type="small" themeColor="textSecondary">
            {t('home.today.points', { done: goal.todayPoints, goal: goal.pointsGoal })}
            {' · '}
            {t('home.today.reviews', { done: goal.todayReviews, goal: goal.goal })}
          </ThemedText>
          </View>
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
      <Button size="mini" align="flex-end" variant="secondary" title={t('trend.allStats')} onPress={() => router.navigate('/stats')} />
    </UnfoldCard>
  );
}

const styles = StyleSheet.create({
  withIcon: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  head: { flex: 1, gap: Spacing.two },
  title: { fontWeight: 600 },
  count: { fontWeight: 600 },
  spread: { justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  link: { alignSelf: 'flex-end' },
});
