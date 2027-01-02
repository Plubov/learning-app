import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ProjectRoadmap, type RoadmapActions } from '@/components/project-roadmap';
import { TimeBanner } from '@/components/time-banner';
import { TimeGoalCard } from '@/components/time-goal-card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { loadCourseTime } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import { activitiesIn, MAX_MILESTONES } from '@/lib/roadmap';
import { suggestActivities, suggestRoadmap } from '@/lib/ai';
import {
  addActivities,
  addActivity,
  addMilestone,
  addMilestones,
  loadProjectPlan,
  updateActivity,
  updateMilestone,
} from '@/lib/roadmap-data';

/**
 * A plain project: its goal, the roadmap of milestones that leads there and
 * the activities of each milestone. The current milestone (the first not
 * reached) is open; tapping another opens it. ⚙ leads to the timer
 * settings (weekly goal, name, delete).
 */
export default function ProjectScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const theme = useTheme();
  const { t } = useT();
  const [reload, setReload] = useState(0);
  const load = useCallback(
    () =>
      loadProjectPlan(courseId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    // `reload` is not read inside: changing it re-runs the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courseId, reload],
  );
  const { data: plan, error } = useFocusQuery(load);
  const loadTime = useCallback(
    () =>
      loadCourseTime(courseId).then(
        (data) => ({ data, error: null }),
        // Without the total the page still works; the banner is left out.
        () => ({ data: null, error: null }),
      ),
    [courseId],
  );
  const { data: time } = useFocusQuery(loadTime);
  const refresh = () => setReload((n) => n + 1);
  const actions: RoadmapActions | null = plan && {
    toggleActivity: async (activity, done) => {
      await updateActivity(activity.id, { done });
      refresh();
    },
    addActivity: async (milestone, title) => {
      const after = activitiesIn(plan.activities, { milestoneId: milestone.id });
      await addActivity(plan.id, { milestoneId: milestone.id }, title, after);
      refresh();
    },
    markReached: async (milestone) => {
      await updateMilestone(milestone.id, { reached: true });
      refresh();
    },
    addMilestone: async (title) => {
      await addMilestone(plan.id, title, plan.milestones);
      refresh();
    },
    openActivity: (activity) => router.push(`/activities/${activity.id}`),
    startMilestone: (milestone) =>
      router.push({ pathname: '/timer/[courseId]', params: { courseId: plan.id, milestone: milestone.id } }),
    startActivity: (activity) =>
      router.push({ pathname: '/timer/[courseId]', params: { courseId: plan.id, activity: activity.id } }),
    openMilestone: (milestone) => router.push(`/milestones/${milestone.id}`),
    editGoal: () => router.push(`/projects/${plan.id}/goal`),
    workNow: () => router.push(`/timer/${plan.id}`),
    suggestMilestones: async () =>
      (await suggestRoadmap(plan.id)).map((title) => ({ title, estimateMinutes: null })),
    addMilestones: async (kept) => {
      // A milestone added by hand while the draft was open can leave less room.
      const room = MAX_MILESTONES - plan.milestones.length;
      await addMilestones(
        plan.id,
        kept.slice(0, Math.max(0, room)).map((s) => s.title),
        plan.milestones,
      );
      refresh();
    },
    suggestActivities: (milestone) => suggestActivities(plan.id, { milestoneId: milestone.id }),
    addActivities: async (milestone, kept) => {
      const after = activitiesIn(plan.activities, { milestoneId: milestone.id });
      await addActivities(plan.id, { milestoneId: milestone.id }, kept, after);
      refresh();
    },
  };

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: plan?.title ?? '',
          headerRight: () => (
            <Pressable
              onPress={() => router.push(`/projects/${courseId}/settings`)}
              accessibilityRole="button"
              accessibilityLabel={t('project.settings')}
              hitSlop={Spacing.three}>
              <ThemedText style={styles.gear}>⚙︎</ThemedText>
            </Pressable>
          ),
        }}
      />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      {!plan && !error && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}
      {plan && actions && (
        <ProjectRoadmap
          plan={plan}
          actions={actions}
          banner={
            <>
              <TimeGoalCard courseId={courseId} />
              {time && <TimeBanner time={time} course={false} />}
            </>
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gear: { fontSize: 22, lineHeight: 28, paddingHorizontal: Spacing.two },
});
