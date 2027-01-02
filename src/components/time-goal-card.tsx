import { router } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { PressScale } from '@/components/press-scale';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration, goalTargets, share, type TimeGoal } from '@/lib/focus';
import { loadFocusProject, type FocusProject } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import { toIsoDate } from '@/lib/streak';

/**
 * The time goal on a course's or project's page: how much per day or week,
 * what was done today, a link to change it, and for a course "Continue" to
 * the choice between exercises and studying alone. Left out while loading
 * and when it cannot be loaded; the page works without it.
 */
export function TimeGoalCard({ courseId }: { courseId: string }) {
  const load = useCallback(
    () =>
      loadFocusProject(courseId).then(
        (data) => ({ data, error: null }),
        () => ({ data: null, error: null }),
      ),
    [courseId],
  );
  const { data } = useFocusQuery(load);
  return data && <TimeGoalView project={data} />;
}

export function TimeGoalView({ project }: { project: FocusProject }) {
  const { t } = useT();
  const theme = useTheme();
  const { goal } = project;
  const targets = goalTargets(goal, project.weekMs - project.todayMs, toIsoDate(new Date()));
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <PressScale
        accessibilityRole="button"
        onPress={() => router.push(`/projects/${project.id}/settings`)}
        style={styles.head}>
        <ThemedText style={[styles.title, styles.grow]}>
          🎯 {goal ? goalText(goal, t) : t('focus.noGoal')}
        </ThemedText>
        <ThemedText type="smallBold" style={{ color: theme.tint }}>
          {t(goal ? 'focus.changeGoal' : 'focus.setGoal')} ›
        </ThemedText>
      </PressScale>
      <View style={styles.today}>
        <ThemedText type="small" themeColor="textSecondary">
          {targets.todayMs
            ? t('focus.today', {
                done: formatDuration(project.todayMs),
                goal: formatDuration(targets.todayMs),
              })
            : t('focus.todayDone', { done: formatDuration(project.todayMs) })}
        </ThemedText>
        {targets.todayMs ? <ProgressBar value={share(project.todayMs, targets.todayMs)} /> : null}
      </View>
      {project.kind !== 'project' && (
        <Button
          title={`${t('focus.continue')} ›`}
          variant="secondary"
          onPress={() => router.push(`/continue/${project.id}`)}
        />
      )}
    </ThemedView>
  );
}

/** "45 min a day", "5 h a week". */
export function goalText(goal: TimeGoal, t: ReturnType<typeof useT>['t']): string {
  return t(goal.per === 'day' ? 'project.everyDay' : 'project.perWeek', {
    time: formatDuration(goal.minutes * 60_000),
  });
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  title: { fontWeight: 600 },
  today: { gap: Spacing.two },
});
