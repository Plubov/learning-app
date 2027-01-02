import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { ListRows } from '@/components/list-rows';
import { PressScale } from '@/components/press-scale';
import { ProgressBar } from '@/components/progress-bar';
import { ScreenTop } from '@/components/screen-top';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration, goalTargets, share } from '@/lib/focus';
import type { FocusProject, StudyWeek } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import { barHeights, weekdayLabel } from '@/lib/stats';
import { toIsoDate } from '@/lib/streak';

const CHART_HEIGHT = 64;

/** The block of colour of the Focus tab: the study time of the last 7 days, a bar per day. */
export function FocusTop({ week }: { week: StudyWeek | null }) {
  const { t, language } = useT();
  const theme = useTheme();
  const total = week ? week.ms.reduce((sum, ms) => sum + ms, 0) : 0;
  const heights = week ? barHeights(week.ms, CHART_HEIGHT) : [];
  return (
    <ScreenTop
      filled
      title={t('tabs.focus')}
      right={
        week && (
          <View style={styles.total}>
            <ThemedText style={[styles.totalText, { color: theme.onHero }]}>{formatDuration(total)}</ThemedText>
            <ThemedText type="small" style={{ color: theme.heroMuted }}>
              {t('focus.lastDays')}
            </ThemedText>
          </View>
        )
      }>
      {week && (
        <View
          style={styles.chart}
          accessible
          accessibilityLabel={week.days
            .map((day, i) => `${weekdayLabel(day, language)} ${formatDuration(week.ms[i])}`)
            .join(', ')}>
          {week.days.map((day, i) => {
            const today = i === week.days.length - 1;
            return (
              <View key={day} style={styles.day}>
                <View
                  style={[
                    styles.dayBar,
                    { height: Math.max(3, heights[i]), backgroundColor: today ? theme.onHero : theme.heroChart },
                  ]}
                />
                <ThemedText style={[styles.dayLabel, { color: today ? theme.onHero : theme.heroMuted }]}>
                  {weekdayLabel(day, language)}
                </ThemedText>
              </View>
            );
          })}
        </View>
      )}
    </ScreenTop>
  );
}

/** The content of the Focus tab: a row per course and project. */
export function FocusOverview({ projects }: { projects: FocusProject[] }) {
  const { t } = useT();
  return (
    <View style={styles.list}>
      {projects.length > 0 ? (
        <ListRows>
          {projects.map((project, i) => (
            <ProjectRow key={project.id} project={project} first={i === 0} />
          ))}
        </ListRows>
      ) : (
        <>
          <ThemedText style={styles.emptyTitle}>{t('focus.empty.title')}</ThemedText>
          <ThemedText themeColor="textSecondary">{t('focus.empty.text')}</ThemedText>
        </>
      )}
      <Button title={t('focus.newProject')} variant="secondary" onPress={() => router.push('/projects/new')} />
      {projects.length > 0 && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t('focus.holdHint')}
        </ThemedText>
      )}
    </View>
  );
}

/**
 * A course or project: its time against its goal in big numbers and the
 * round button to continue (black for the first, the one worked on most).
 * The row itself opens its page; holding it, its goal and settings.
 */
function ProjectRow({ project, first }: { project: FocusProject; first: boolean }) {
  const { t } = useT();
  const theme = useTheme();
  const plain = project.kind === 'project';
  const targets = goalTargets(project.goal, project.weekMs - project.todayMs, toIsoDate(new Date()));
  const weekMet = targets.weekMs !== null && project.weekMs >= targets.weekMs;
  const todayMet = targets.todayMs !== null && targets.todayMs > 0 && project.todayMs >= targets.todayMs;
  const openSettings = () => router.push(`/projects/${project.id}/settings`);
  // Right click opens the same as holding; the browser's own menu is not
  // shown. (`onContextMenu` exists only on the web: hence the cast.)
  const contextMenu =
    Platform.OS === 'web'
      ? ({
          onContextMenu: (event: { preventDefault: () => void }) => {
            event.preventDefault();
            openSettings();
          },
        } as object)
      : {};

  const daily = project.goal?.per === 'day' && targets.todayMs !== null;
  const done = daily ? project.todayMs : project.weekMs;
  const goal = daily ? targets.todayMs : targets.weekMs;
  const unit =
    goal === null
      ? t('focus.onlyWeek')
      : t(daily ? 'focus.ofToday' : 'focus.ofWeek', { goal: formatDuration(goal) });
  const note = weekMet
    ? t('focus.weekGoalMet')
    : todayMet
      ? t('focus.todayGoalMet')
      : daily
        ? t('focus.weekDone', { done: formatDuration(project.weekMs) })
        : project.todayMs > 0
          ? t('focus.todayDone', { done: formatDuration(project.todayMs) })
          : null;

  return (
    <View style={styles.project}>
      <View style={styles.head}>
        <PressScale
          // A plain project opens its goal and roadmap, a course the course screen.
          onPress={() => router.push(plain ? `/projects/${project.id}` : `/courses/${project.id}`)}
          onLongPress={openSettings}
          delayLongPress={400}
          accessibilityRole="button"
          accessibilityLabel={`${project.title}, ${formatDuration(done)} ${unit}`}
          accessibilityHint={t('focus.openHint')}
          accessibilityActions={[{ name: 'longpress' }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'longpress') openSettings();
          }}
          {...contextMenu}
          style={styles.grow}>
          <ThemedText style={styles.title} numberOfLines={2}>
            {project.title}
          </ThemedText>
          <View style={styles.time}>
            <ThemedText style={styles.done}>{formatDuration(done)}</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.unit}>
              {unit}
            </ThemedText>
          </View>
        </PressScale>
        <PressScale
          small
          // Exercises or alone is a question for courses only.
          onPress={() => router.push(plain ? `/timer/${project.id}` : `/continue/${project.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${t('focus.continue')}: ${project.title}`}
          style={[styles.go, { backgroundColor: first ? theme.tint : theme.tintSoft }]}>
          <AppIcon name="arrow" color={first ? theme.onTint : theme.tint} />
        </PressScale>
      </View>
      {goal !== null && <ProgressBar value={share(done, goal)} />}
      {note && (
        <ThemedText type="small" themeColor="textSecondary">
          {note}
        </ThemedText>
      )}
      {project.goal === null && (
        <Pressable accessibilityRole="link" hitSlop={Spacing.two} onPress={openSettings} style={styles.setGoal}>
          <ThemedText type="small" style={styles.link}>
            {t('focus.setGoal')}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  total: { alignItems: 'flex-end' },
  totalText: { fontSize: 17, lineHeight: 22, fontWeight: 500 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  day: { flex: 1, gap: 6 },
  dayBar: { borderRadius: 5 },
  dayLabel: { fontSize: 12, lineHeight: 16, fontWeight: 500, textAlign: 'center' },

  list: { paddingHorizontal: Spacing.two, paddingTop: Spacing.three, gap: Spacing.three },
  project: { gap: Spacing.two + Spacing.one },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  grow: { flex: 1, gap: Spacing.one },
  title: { fontWeight: 500 },
  time: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: Spacing.two },
  done: { fontSize: 34, lineHeight: 42, fontWeight: 500 },
  unit: { fontSize: 15 },
  go: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  setGoal: { alignSelf: 'flex-start' },
  link: { textDecorationLine: 'underline' },
  emptyTitle: { fontSize: 24, lineHeight: 30, fontWeight: 500 },
  center: { textAlign: 'center' },
});
