import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { CardButton, CardChip, CardProgress, CardText, ColorCard } from '@/components/color-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TrendChart } from '@/components/trend-chart';
import { UnfoldCard } from '@/components/unfold-card';
import { CardInk, Radius, Spacing } from '@/constants/theme';
import { useTokens } from '@/hooks/use-theme';
import { formatDuration, goalTargets, share } from '@/lib/focus';
import type { FocusProject, StudyWeek } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import { toIsoDate } from '@/lib/streak';

const MINUTE = 60_000;

/** The content of the Focus tab: the last 7 days, then a card per course and project. */
export function FocusOverview({ projects, week }: { projects: FocusProject[]; week: StudyWeek }) {
  const { t } = useT();
  return (
    <>
      {projects.length > 0 ? (
        <>
          <ThemedText themeColor="textSecondary">{t('focus.subtitle')}</ThemedText>
          <WeekBanner week={week} />
        </>
      ) : (
        <ThemedView type="tintSoft" style={styles.empty}>
          <ThemedText style={styles.emptyTitle}>{t('focus.empty.title')}</ThemedText>
          <ThemedText themeColor="textSecondary">{t('focus.empty.text')}</ThemedText>
        </ThemedView>
      )}

      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
      {projects.length > 0 && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t('focus.holdHint')}
        </ThemedText>
      )}

      <Button title={t('focus.newProject')} variant="secondary" onPress={() => router.push('/projects/new')} />
    </>
  );
}

/** "Study time, last 7 days" with the total; unfolds to the trend line. */
function WeekBanner({ week }: { week: StudyWeek }) {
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
  const plain = project.kind === 'project';
  const targets = goalTargets(project.goal, project.weekMs - project.todayMs, toIsoDate(new Date()));
  const weekMet = targets.weekMs !== null && project.weekMs >= targets.weekMs;
  const todayMet = targets.todayMs !== null && targets.todayMs > 0 && project.todayMs >= targets.todayMs;
  const openSettings = () => router.push(`/projects/${project.id}/settings`);

  return (
    <ColorCard
      id={project.id}
      // A plain project opens its goal and roadmap, a course the course screen.
      onPress={() => router.push(plain ? `/projects/${project.id}` : `/courses/${project.id}`)}
      onLongPress={openSettings}
      accessibilityLabel={project.title}
      accessibilityHint={t('focus.openHint')}
      footer={
        <View style={styles.footer}>
          {project.goal === null && (
            <Pressable accessibilityRole="link" hitSlop={Spacing.two} onPress={openSettings} style={styles.setGoal}>
              <ThemedText type="smallBold" style={styles.link}>
                🎯 {t('focus.setGoal')} ›
              </ThemedText>
            </Pressable>
          )}
          <CardButton
            label={`${t('focus.continue')} ›`}
            // Exercises or alone is a question for courses only.
            onPress={() => router.push(plain ? `/timer/${project.id}` : `/continue/${project.id}`)}
          />
        </View>
      }>
      <View style={styles.chips}>
        <CardChip label={plain ? `💼 ${t('focus.kind.project')}` : `📘 ${t('focus.kind.course')}`} />
        {weekMet ? (
          <CardChip label={t('focus.weekGoalMet')} />
        ) : (
          todayMet && <CardChip label={t('focus.todayGoalMet')} />
        )}
      </View>
      <CardText numberOfLines={2}>{project.title}</CardText>

      {targets.todayMs ? (
        <>
          <CardText kind="soft">
            {t('focus.today', { done: formatDuration(project.todayMs), goal: formatDuration(targets.todayMs) })}
          </CardText>
          <CardProgress value={share(project.todayMs, targets.todayMs)} />
        </>
      ) : (
        <CardText kind="soft">{t('focus.todayDone', { done: formatDuration(project.todayMs) })}</CardText>
      )}

      <CardText kind="soft">
        {targets.weekMs !== null
          ? t('focus.week', { done: formatDuration(project.weekMs), goal: formatDuration(targets.weekMs) })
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
  footer: { gap: Spacing.three },
  setGoal: { alignSelf: 'flex-start' },
  link: { color: CardInk.text, textDecorationLine: 'underline' },
});
