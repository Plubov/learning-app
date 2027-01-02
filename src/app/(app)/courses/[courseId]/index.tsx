import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActivityList } from '@/components/activity-list';
import { AppIcon, isAppIcon, type AppIconName } from '@/components/app-icon';
import { Button } from '@/components/button';
import { IconTile } from '@/components/icon-tile';
import { CourseSkills } from '@/components/course-skills';
import { CoursePath } from '@/components/course-path';
import { RemoveButton } from '@/components/remove-button';
import { Screen } from '@/components/screen';
import { SuggestionDraft } from '@/components/suggestion-draft';
import { TimeBanner } from '@/components/time-banner';
import { TimeGoalCard } from '@/components/time-goal-card';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PressScale } from '@/components/press-scale';
import { CardShadow, raised, Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { planCourse, suggestActivities } from '@/lib/ai';
import { progressPercent, stepLabel } from '@/lib/course-progress';
import { dueReview, reviewStops } from '@/lib/review-stops';
import { loadCourseOverview, removeCourse, removeSchedule, updateDeck } from '@/lib/courses';
import { daysUntil, isValidDate } from '@/lib/exam';
import { loadCourseTime } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import { preloadLesson } from '@/lib/lesson-preload';
import { courseWeek } from '@/lib/proficiency';
import { activitiesIn, currentStage } from '@/lib/roadmap';
import { addActivities, addActivity, loadActivities, updateActivity } from '@/lib/roadmap-data';

/**
 * A course: where the learner stands, the button into the next lesson, the
 * tools of the course (tutor; material and homework for study courses), and
 * the whole course as a path of stops.
 */
export default function CourseScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const theme = useTheme();
  const { t } = useT();
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  // The exam date as typed; null until the learner edits it (then the stored one shows).
  const [examDraft, setExamDraft] = useState<string | null>(null);

  const load = useCallback(
    () =>
      loadCourseOverview(courseId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    // `reload` is not read inside: changing it re-runs the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courseId, reload],
  );
  const { data: course, error, loading } = useFocusQuery(load);
  // The learner's own activities in the course's stages (outside the app).
  const [ownReload, setOwnReload] = useState(0);
  const loadOwn = useCallback(
    () =>
      loadActivities(courseId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({ data: null, error: { message: String(reason) } }),
      ),
    // `ownReload` is not read inside: changing it re-runs the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courseId, ownReload],
  );
  const { data: own } = useFocusQuery(loadOwn);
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

  // In a course the learner has begun, the next lesson is written in the
  // background while this page is open, so "Start" does not wait for AI.
  const upcoming = course?.lessons.find((l) => !l.completed) ?? null;
  const begun = course?.lessons.some((l) => l.started) ?? false;
  const preloadId = begun && upcoming && !upcoming.started ? upcoming.id : null;
  useEffect(() => {
    if (preloadId) preloadLesson(preloadId);
  }, [preloadId]);

  async function dropSchedule() {
    setPlanError(null);
    try {
      await removeSchedule(courseId);
      setReload((n) => n + 1);
    } catch (reason) {
      setPlanError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  /** Changes a setting of the course's deck: priority, in the daily reviews, exam date. */
  async function changeDeck(change: Parameters<typeof updateDeck>[1]) {
    if (!course?.deck) return;
    setPlanError(null);
    try {
      await updateDeck(course.deck.id, change);
      setExamDraft(null);
      setReload((n) => n + 1);
    } catch (reason) {
      setPlanError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function plan() {
    setPlanning(true);
    setPlanError(null);
    try {
      await planCourse(courseId);
      setReload((n) => n + 1);
    } catch (reason) {
      setPlanError(reason instanceof Error ? reason.message : String(reason));
    }
    setPlanning(false);
  }

  if (!course) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
        {loading && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}
      </Screen>
    );
  }

  const study = course.kind === 'study';

  // No plan yet: a study course waits for its material first; otherwise
  // planning failed or was interrupted on the "new course" screen.
  if (!course.plannedAt) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('course.title') }} />
        <ThemedText style={styles.title}>{course.goal}</ThemedText>
        {study ? (
          <>
            <ThemedText themeColor="textSecondary">{t('course.twoSteps')}</ThemedText>
            <ToolCard
              icon="📚"
              title={t('course.addMaterial')}
              subtitle={t('course.addMaterialSub')}
              onPress={() => router.push(`/courses/${courseId}/materials`)}
            />
            {planning && (
              <ThemedText type="small" themeColor="textSecondary">
                {t('course.planning')}
              </ThemedText>
            )}
            {planError && <ThemedText style={{ color: theme.danger }}>{planError}</ThemedText>}
            <Button title={t('course.createPlan2')} onPress={plan} busy={planning} />
          </>
        ) : (
          <>
            <ThemedText themeColor="textSecondary">{t('course.noPlan')}</ThemedText>
            {planError && <ThemedText style={{ color: theme.danger }}>{planError}</ThemedText>}
            <Button title={t('course.createPlan')} onPress={plan} busy={planning} />
          </>
        )}
        <RemoveButton
          title={t('remove.course')}
          explanation={t('remove.courseHint')}
          onRemove={async () => {
            await removeCourse(courseId);
            router.dismissTo('/courses');
          }}
        />
      </Screen>
    );
  }

  const lessons = course.lessons;
  const stageNow = currentStage(course.stages.length, lessons);
  const done = lessons.filter((l) => l.completed).length;
  const percent = progressPercent(done, lessons.length);
  const next = lessons.find((l) => !l.completed) ?? null;
  const reviews = reviewStops(
    lessons.map((l) => ({ id: l.id, position: l.position, completed: l.completed, reviewed: l.reviewed })),
  );
  // A review that is due comes before the next lesson.
  const due = dueReview(reviews);
  const totalWeeks = lessons.reduce((max, l) => Math.max(max, l.week), 1);
  const week = Math.min(courseWeek(course.plannedAt, new Date()), totalWeeks);
  // Lessons planned for earlier weeks that are not finished yet.
  const behind = lessons.filter((l) => !l.completed && l.week < week).length;
  const deck = course.deck;
  const examText = examDraft ?? deck?.examDate ?? '';
  const examValid = examText.trim() === '' || isValidDate(examText.trim());
  const examDays = deck?.examDate ? daysUntil(deck.examDate, new Date()) : null;
  const openLesson = (lessonId: string) => router.push(`/courses/${courseId}/lessons/${lessonId}`);
  const openReview = (afterId: string) => router.push(`/courses/${courseId}/review/${afterId}`);

  return (
    <Screen>
      <Stack.Screen options={{ title: course.title ?? t('course.title') }} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}

      <View style={[styles.hero, { backgroundColor: theme.hero }, raised(theme.hero)]}>
        <View style={styles.spread}>
          <ThemedText
            style={[styles.heroCount, { color: theme.onHero }]}
            accessibilityLabel={t('course.progressLabel', { n: percent })}>
            {percent} %
          </ThemedText>
          <ThemedText type="small" style={{ color: theme.onHero }}>
            {course.scheduled ? `${t('course.week', { week, total: totalWeeks })} · ` : ''}
            {t('course.lessonsDone', { done, total: lessons.length })}
          </ThemedText>
        </View>
        <View style={styles.heroTrack}>
          <View style={[styles.heroBar, { width: `${percent}%` }]} />
        </View>
        {course.scheduled && next && (
          <ThemedText type="small" style={{ color: theme.onHero }}>
            {behind > 0 ? t('course.behind', { n: behind }) : t('course.onSchedule')}
          </ThemedText>
        )}
        {due ? (
          <>
            <View style={styles.iconRow}>
              <AppIcon name="review" size={28} />
              <ThemedText style={[styles.heroNext, styles.grow, { color: theme.onHero }]} numberOfLines={2}>
                {t('stop.title')}: {t('stop.lessons', { n: due.afterPosition })}
              </ThemedText>
            </View>
            <PressScale
              accessibilityRole="button"
              onPress={() => openReview(due.afterId)}
              style={[
                styles.heroButton,
                { backgroundColor: theme.tintSoft },
              ]}>
              <ThemedText style={[styles.heroButtonText, { color: theme.tint }]}>
                {t('stop.start')} ›
              </ThemedText>
            </PressScale>
          </>
        ) : next ? (
          <>
            <ThemedText style={[styles.heroNext, { color: theme.onHero }]} numberOfLines={2}>
              {t('common.lessonTitle', { n: next.position, title: next.title })}
            </ThemedText>
            <PressScale
              accessibilityRole="button"
              onPress={() => openLesson(next.id)}
              style={[
                styles.heroButton,
                { backgroundColor: theme.tintSoft },
              ]}>
              <ThemedText style={[styles.heroButtonText, { color: theme.tint }]}>
                {t(stepLabel(next.learned ? 'practise' : next.started ? 'learn' : 'start'))} ›
              </ThemedText>
            </PressScale>
          </>
        ) : (
          <ThemedText style={[styles.heroNext, { color: theme.onHero }]}>{t('course.allDone')}</ThemedText>
        )}
      </View>

      {planError && <ThemedText style={{ color: theme.danger }}>{planError}</ThemedText>}

      <TimeGoalCard courseId={courseId} />
      {time && <TimeBanner time={time} course />}

      <View style={styles.tools}>
        {deck && (
          <ToolCard
            icon="cards"
            title={t('course.flashcards')}
            subtitle={t('course.flashcardsSub')}
            onPress={() => router.push({ pathname: '/review', params: { deckId: deck.id } })}
          />
        )}
        {deck && (
          <>
            <ToolCard
              icon="➕"
              title={t(deck.language ? 'course.addWords' : 'course.addFacts')}
              subtitle={t(deck.language ? 'course.addWordsSub' : 'course.addFactsSub')}
              onPress={() => router.push(`/decks/${deck.id}/items/new`)}
            />
            {/* The weakest items of the whole course, without AI; see gym.ts. */}
            {lessons.some((l) => l.started) && (
              <ToolCard
                icon="🏋️"
                title={t('course.gym')}
                subtitle={t(deck.language ? 'course.gymSub' : 'course.gymSubFacts')}
                onPress={() => router.push(`/courses/${courseId}/gym`)}
              />
            )}
          </>
        )}
        <ToolCard
          icon="💬"
          title={t('course.tutor')}
          subtitle={t('course.tutorSub')}
          onPress={() => router.push(`/courses/${courseId}/chat`)}
        />
        {study && (
          <>
            <ToolCard
              icon="📚"
              title={t('course.material')}
              subtitle={t('course.materialSub')}
              onPress={() => router.push(`/courses/${courseId}/materials`)}
            />
            <ToolCard
              icon="📝"
              title={t('course.homework')}
              subtitle={t('course.homeworkSub')}
              onPress={() => router.push(`/courses/${courseId}/homework`)}
            />
          </>
        )}
      </View>

      {deck && <CourseSkills courseId={courseId} />}

      {course.summary && (
        <ThemedText type="small" themeColor="textSecondary">
          {course.summary}
        </ThemedText>
      )}

      <CoursePath
        stages={course.stages}
        lessons={lessons}
        nextId={due ? null : (next?.id ?? null)}
        reviews={reviews}
        dueReviewId={due?.afterId ?? null}
        onOpen={(lesson) => openLesson(lesson.id)}
        onReview={(stop) => openReview(stop.afterId)}
        stageExtra={(stageIndex) => {
          // Like lessons, activities of a stage a newer, shorter plan no
          // longer has are shown in the last stage.
          const lastStage = course.stages.length - 1;
          const inStage = own
            ? activitiesIn(
                own.activities.map((a) =>
                  a.stage === null ? a : { ...a, stage: Math.min(a.stage, lastStage) },
                ),
                { stage: stageIndex },
              )
            : [];
          if (!own || (stageIndex !== stageNow && inStage.length === 0)) return null;
          return (
            <View style={styles.own}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {t('course.ownActivities')}
              </ThemedText>
              <ActivityList
                activities={inStage}
                spentMs={own.spentMs}
                onToggle={async (activity, isDone) => {
                  await updateActivity(activity.id, { done: isDone });
                  setOwnReload((n) => n + 1);
                }}
                onOpen={(activity) => router.push(`/activities/${activity.id}`)}
                onStart={(activity) =>
                  router.push({ pathname: '/timer/[courseId]', params: { courseId, activity: activity.id } })
                }
                onAdd={
                  stageIndex === stageNow
                    ? async (title) => {
                        await addActivity(courseId, { stage: stageIndex }, title, inStage);
                        setOwnReload((n) => n + 1);
                      }
                    : undefined
                }
              />
              {stageIndex === stageNow && (
                <SuggestionDraft
                  label={`✨ ${t('suggest.activities')}`}
                  suggest={() => suggestActivities(courseId, { stage: stageIndex })}
                  add={async (kept) => {
                    await addActivities(courseId, { stage: stageIndex }, kept, inStage);
                    setOwnReload((n) => n + 1);
                  }}
                />
              )}
            </View>
          );
        }}
      />

      {deck && (
        <ThemedView type="backgroundElement" style={styles.settings}>
          <ThemedText style={styles.toolTitle}>{t('course.settings')}</ThemedText>
          <Button
            title={deck.priority ? t('course.priorityOn') : t('course.priorityOff')}
            icon={deck.priority ? 'star' : 'starOutline'}
            variant="secondary"
            onPress={() => changeDeck({ priority: !deck.priority })}
          />
          <Button
            title={deck.active ? t('course.activeOn') : t('course.activeOff')}
            icon={deck.active ? 'check' : 'pause'}
            variant="secondary"
            onPress={() => changeDeck({ active: !deck.active })}
          />
          <TextField
            label={t('course.exam')}
            placeholder="2027-02-14"
            value={examText}
            onChangeText={setExamDraft}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ThemedText type="small" themeColor={examValid ? 'textSecondary' : 'danger'}>
            {!examValid
              ? t('course.examInvalid')
              : examDraft === null && examDays !== null
                ? examDays > 0
                  ? t('course.examIn', { n: examDays })
                  : examDays === 0
                    ? t('course.examToday')
                    : t('course.examPast')
                : t('course.examHint')}
          </ThemedText>
          {examDraft !== null && (
            <Button
              title={t('course.examSave')}
              disabled={!examValid}
              onPress={() => changeDeck({ exam_date: examText.trim() === '' ? null : examText.trim() })}
            />
          )}
        </ThemedView>
      )}

      {course.scheduled && (
        // No AI needed for this: the lessons and their order stay as they are.
        <Button title={t('course.hideWeeks')} variant="secondary" onPress={dropSchedule} />
      )}

      <RemoveButton
        title={t('remove.course')}
        explanation={t('remove.courseHint')}
        onRemove={async () => {
          await removeCourse(courseId);
          router.dismissTo('/courses');
        }}
      />
    </Screen>
  );
}

/** A tappable card for one of the course's tools. */
function ToolCard({
  icon,
  title,
  subtitle,
  onPress,
}: {
  /** One of the app's icons, or an emoji where none fits. */
  icon: AppIconName | string;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <PressScale
      onPress={onPress}
      accessibilityRole="button"
      style={[
        styles.tool,
        CardShadow,
        { backgroundColor: theme.backgroundElement },
      ]}>
      {isAppIcon(icon) ? <IconTile icon={icon} size={44} /> : <IconTile label={icon} size={44} />}
      <View style={styles.grow}>
        <ThemedText style={styles.toolTitle}>{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
          {subtitle}
        </ThemedText>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  own: { gap: Spacing.two, marginTop: Spacing.three, marginBottom: Spacing.two },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: Spacing.two },
  title: { fontSize: 22, lineHeight: 30, fontWeight: 700 },

  hero: { padding: Spacing.four, borderRadius: Radius.sheet, gap: Spacing.two },
  heroCount: { fontSize: 28, lineHeight: 36, fontWeight: 700 },
  heroTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.3)', overflow: 'hidden' },
  heroBar: { height: '100%', borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.95)' },
  heroNext: { fontSize: 18, lineHeight: 26, fontWeight: 700, marginTop: Spacing.two },
  heroButton: {
    borderRadius: Radius.button,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  heroButtonText: { fontSize: 17, lineHeight: 24, fontWeight: 600 },

  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tool: {
    flexGrow: 1,
    flexBasis: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  settings: { padding: Spacing.three, borderRadius: Radius.card, gap: Spacing.two },
  toolTitle: { fontSize: 16, lineHeight: 24, fontWeight: 600 },
});
