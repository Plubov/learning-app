import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { CardChip, CardProgress, CardText, ColorCard, PlayButton } from '@/components/color-card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TodayCard, type TodayActions } from '@/components/today-card';
import { TrendChart } from '@/components/trend-chart';
import { UnfoldCard } from '@/components/unfold-card';
import { CardInk, Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme, useTokens } from '@/hooks/use-theme';
import { formatDuration, share, todayGoalMs } from '@/lib/focus';
import { loadFocusProjects, loadFocusWeek, type FocusProject, type FocusWeek } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import { updateActivity } from '@/lib/roadmap-data';
import { toIsoDate } from '@/lib/streak';
import { leftOver, MAX_TODAY, todayList } from '@/lib/today';
import { carryOver, loadTodayData } from '@/lib/today-data';

const MINUTE = 60_000;

/**
 * The Focus tab: a banner with the focus time of the last 7 days (tap it
 * for the trend as a line), then every course and project as a coloured
 * card with the time worked on it today and this week against its goals,
 * and ▶ to start the timer. Holding a card (right click on a computer)
 * opens its settings, where a project can also be deleted. Only what was
 * achieved is shown, never what is still missing.
 */
export default function FocusScreen() {
  const { t } = useT();
  const theme = useTheme();
  const [reload, setReload] = useState(0);
  const load = useCallback(
    () =>
      Promise.all([loadFocusProjects(), loadTodayData()])
        .then(async ([projects, today]) => ({
          projects,
          today,
          week: await loadFocusWeek(projects.map((p) => p.id)),
        }))
        .then(
          (data) => ({ data, error: null }),
          (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
        ),
    // `reload` is not read inside: changing it re-runs the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reload],
  );
  const { data, error, loading } = useFocusQuery(load);
  const projects = data?.projects;
  const today = toIsoDate(new Date());
  const refresh = () => setReload((n) => n + 1);
  const todayActions: TodayActions = {
    toggle: async (entry, done) => {
      await updateActivity(entry.id, { done });
      refresh();
    },
    start: (entry) =>
      entry.kind === 'activity'
        ? router.push({ pathname: '/timer/[courseId]', params: { courseId: entry.courseId, activity: entry.id } })
        : entry.lessonId && router.push(`/courses/${entry.courseId}/lessons/${entry.lessonId}`),
    plan: () => router.push('/today'),
    carryOver: async () => {
      if (!data) return;
      await carryOver(leftOver(data.today.entries, today).slice(0, MAX_TODAY), today);
      refresh();
    },
  };

  return (
    <Screen>
      <ThemedText themeColor="textSecondary">{t('focus.subtitle')}</ThemedText>
      {data && data.projects.length > 0 && (
        <TodayCard
          list={todayList(data.today.entries, today)}
          leftOver={leftOver(data.today.entries, today)}
          actions={todayActions}
        />
      )}
      {data && data.projects.length > 0 && <WeekBanner week={data.week} />}
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      {loading && !data && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}

      {projects?.length === 0 && (
        <ThemedView type="tintSoft" style={styles.empty}>
          <ThemedText style={styles.emptyTitle}>{t('focus.empty.title')}</ThemedText>
          <ThemedText themeColor="textSecondary">{t('focus.empty.text')}</ThemedText>
        </ThemedView>
      )}

      {projects?.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
      {projects && projects.length > 0 && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t('focus.holdHint')}
        </ThemedText>
      )}

      <Button
        title={t('focus.newProject')}
        variant="secondary"
        onPress={() => router.push('/projects/new')}
      />
    </Screen>
  );
}

/** "Focus time, last 7 days" with the total; unfolds to the trend line. */
function WeekBanner({ week }: { week: FocusWeek }) {
  const { t } = useT();
  const { cardShadow } = useTokens();
  const total = week.ms.reduce((sum, ms) => sum + ms, 0);
  const today = week.ms[week.ms.length - 1] ?? 0;
  return (
    <ThemedView type="backgroundElement" style={[styles.banner, cardShadow]}>
      <UnfoldCard
        hint={t('trend.hint')}
        header={
          <View style={styles.bannerHead}>
            <ThemedText type="small" themeColor="textSecondary">
              ⏱️ {t('focus.last7')}
            </ThemedText>
            <ThemedText style={styles.total}>{formatDuration(total)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('focus.todayDone', { done: formatDuration(today) })}
            </ThemedText>
          </View>
        }>
        <TrendChart
          values={week.ms.map((ms) => Math.floor(ms / MINUTE))}
          days={week.days}
          format={(min) => formatDuration(min * MINUTE)}
        />
      </UnfoldCard>
    </ThemedView>
  );
}

function ProjectCard({ project }: { project: FocusProject }) {
  const { t } = useT();
  const goalToday = todayGoalMs(
    project.weeklyMinutes,
    project.weekMs - project.todayMs,
    toIsoDate(new Date()),
  );
  const weekGoal = project.weeklyMinutes === null ? null : project.weeklyMinutes * MINUTE;
  const weekMet = weekGoal !== null && project.weekMs >= weekGoal;
  const openSettings = () => router.push(`/projects/${project.id}/settings`);
  // A plain project opens its goal and roadmap, a course the course screen.
  const openPage = () =>
    router.push(project.kind === 'project' ? `/projects/${project.id}` : `/courses/${project.id}`);

  return (
    <ColorCard
      id={project.id}
      onPress={openPage}
      onLongPress={openSettings}
      accessibilityLabel={project.title}
      accessibilityHint={t('focus.openHint')}
      action={<PlayButton label={t('focus.workNow')} onPress={() => router.push(`/timer/${project.id}`)} />}
      footer={
        weekGoal === null && (
          <Pressable
            accessibilityRole="link"
            hitSlop={Spacing.two}
            onPress={openSettings}
            style={styles.setGoal}>
            <ThemedText type="smallBold" style={styles.link}>
              {t('focus.setGoal')} ›
            </ThemedText>
          </Pressable>
        )
      }>
      <View style={styles.chips}>
        <CardChip
          label={
            project.kind === 'project' ? `💼 ${t('focus.kind.project')}` : `📘 ${t('focus.kind.course')}`
          }
        />
        {weekMet && <CardChip label={t('focus.weekGoalMet')} />}
      </View>
      <CardText numberOfLines={2}>{project.title}</CardText>

      {goalToday !== null && goalToday > 0 ? (
        <>
          <CardText kind="soft">
            {t('focus.today', { done: formatDuration(project.todayMs), goal: formatDuration(goalToday) })}
          </CardText>
          <CardProgress value={share(project.todayMs, goalToday)} />
        </>
      ) : (
        <CardText kind="soft">{t('focus.todayDone', { done: formatDuration(project.todayMs) })}</CardText>
      )}

      <CardText kind="soft">
        {weekGoal !== null
          ? t('focus.week', { done: formatDuration(project.weekMs), goal: formatDuration(weekGoal) })
          : t('focus.weekDone', { done: formatDuration(project.weekMs) })}
      </CardText>
    </ColorCard>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: Radius.sheet, padding: Spacing.three + Spacing.one },
  bannerHead: { gap: 2 },
  total: { fontSize: 28, lineHeight: 36, fontWeight: 700 },
  empty: { padding: Spacing.three, borderRadius: Radius.card, gap: Spacing.two },
  emptyTitle: { fontSize: 18, lineHeight: 26, fontWeight: 700 },
  center: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  setGoal: { alignSelf: 'flex-start' },
  link: { color: CardInk.text, textDecorationLine: 'underline' },
});
