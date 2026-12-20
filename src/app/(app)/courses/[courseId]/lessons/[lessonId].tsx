import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { PracticeSession } from '@/components/session/practice-session';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { raised, Radius, Spacing } from '@/constants/theme';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { generatePractice, prepareConversation, regenerateLesson } from '@/lib/ai';
import { CourseStepBar } from '@/components/session/course-step';
import { loadLessonDetail, markLessonCompleted, type CourseStep, type LessonDetail } from '@/lib/courses';
import { useT } from '@/lib/i18n';
import { ensureLessonPrepared, preloadLessonAfter } from '@/lib/lesson-preload';
import type { FlowPage } from '@/lib/lesson-flow';
import {
  buildLessonRun,
  extraPracticeRun,
  lessonLang,
  startMode,
  teachUnits,
  type RunMode,
} from '@/lib/lesson-run';

/** What runs: the lesson ('full' or 'practice'), its introduction only ('teach'), or extra practice. */
type RunKind = RunMode | 'extra';

/**
 * What the screen shows. A run's pages are built once when it opens (they
 * are shuffled), so a reload of the lesson in the background cannot
 * reorder them.
 */
type View_ =
  | { kind: 'overview' }
  | {
      kind: 'run';
      run: RunKind;
      /** Changes with every new session, so its state starts fresh. */
      key: number;
      pages: FlowPage[];
    };

type Working = 'prepare' | 'extra' | 'regenerate' | null;

/**
 * A lesson: its title and one button. The first time, the lesson runs from
 * start to end in one session: each new thing is taught with an example and
 * used at once in a sentence, then everything is repeated (with a
 * conversation in language courses), then a short final test. After that the
 * button practises the lesson again. "Teach me again" and "Extra practice"
 * are small links below, for when the learner wants more.
 * AI writes the lesson once (on the first "Start lesson", or earlier in
 * the background: while a lesson is open, the next one is written), and
 * fresh exercises only for extra practice. "Regenerate" writes a started
 * lesson anew with the current AI model; its items (flashcards) stay.
 */
export default function LessonScreen() {
  const { courseId, lessonId } = useLocalSearchParams<{
    courseId: string;
    lessonId: string;
  }>();
  const theme = useTheme();
  const { t } = useT();
  const [reload, setReload] = useState(0);
  const [working, setWorking] = useState<Working>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  // The course's progress before and after the lesson just finished, for its result page.
  const [step, setStep] = useState<CourseStep | null>(null);
  const [view, setView] = useState<View_>({ kind: 'overview' });
  // "Regenerate" asks first; then a note says it is done.
  const [regen, setRegen] = useState<'ask' | 'done' | null>(null);

  const load = useCallback(
    () =>
      loadLessonDetail(lessonId).then(
        (data) => ({ data, error: null }),
        (reason: unknown) => ({
          data: null,
          error: { message: String(reason) },
        }),
      ),
    // `reload` is not read inside: changing it re-runs the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lessonId, reload],
  );
  const { data: lesson, error, loading } = useFocusQuery(load);

  // While this lesson is open, the next one is written in the background,
  // so going on to it does not mean waiting for AI.
  const started = lesson?.started ?? false;
  const position = lesson?.position;
  useEffect(() => {
    if (started && position !== undefined) preloadLessonAfter(courseId, position);
  }, [courseId, started, position]);

  /** Opens a run; false when it has no pages (then AI is asked for exercises). */
  function open(from: LessonDetail, run: RunKind): boolean {
    if (!from.explanation) return false;
    const source = { ...from, explanation: from.explanation };
    const pages = run === 'extra' ? extraPracticeRun(source) : buildLessonRun(source, run);
    if (pages.length === 0) return false;
    setView({ kind: 'run', run, key: new Date().getTime(), pages });
    return true;
  }

  async function start(from: LessonDetail) {
    setAiError(null);
    if (from.started) {
      // A lesson whose guided run was finished continues with practice.
      const run = startMode(from);
      // An older lesson without practice written yet gets it from AI first.
      if (!open(from, run)) await extra(from);
      return;
    }
    setWorking('prepare');
    try {
      // Waits for a preload that is already writing it.
      await ensureLessonPrepared(from.id);
      const fresh = await loadLessonDetail(from.id);
      open(fresh, 'full');
      setReload((n) => n + 1);
    } catch (reason) {
      setAiError(reason instanceof Error ? reason.message : String(reason));
    }
    setWorking(null);
  }

  /** New exercises for the learner's level, and a new conversation in language courses. */
  async function extra(from: LessonDetail) {
    setWorking('extra');
    setAiError(null);
    try {
      const proficiency = Object.fromEntries(from.items.map((item) => [item.id, item.proficiency]));
      await Promise.all([
        generatePractice(from.id, proficiency),
        from.targetLang ? prepareConversation(from.id) : Promise.resolve(),
      ]);
      const fresh = await loadLessonDetail(from.id);
      open(fresh, 'extra');
      setReload((n) => n + 1);
    } catch (reason) {
      setAiError(reason instanceof Error ? reason.message : String(reason));
    }
    setWorking(null);
  }

  /** Writes the lesson anew with the current AI model; its items stay. */
  async function regenerate(from: LessonDetail) {
    setWorking('regenerate');
    setAiError(null);
    setRegen(null);
    try {
      // The conversation separately (see regenerateLesson); the lesson is
      // already rewritten, so a failure there is not shown.
      if (await regenerateLesson(from.id)) await prepareConversation(from.id).catch(() => {});
      setRegen('done');
      setReload((n) => n + 1);
    } catch (reason) {
      setAiError(reason instanceof Error ? reason.message : String(reason));
    }
    setWorking(null);
  }

  function closeRun() {
    setView({ kind: 'overview' });
    setReload((n) => n + 1);
  }

  if (!lesson) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
        {loading && <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>}
      </Screen>
    );
  }

  if (view.kind === 'run') {
    const lang = lessonLang(lesson.explanation);
    const taught = lesson.explanation ? teachUnits({ ...lesson, explanation: lesson.explanation }) : null;
    // The run that completes the lesson: the whole lesson, or practising it again.
    const completes = view.run === 'full' || view.run === 'practice';
    const title =
      view.run === 'full' && !lesson.completed
        ? t('session.lessonComplete')
        : view.run === 'teach'
          ? t('session.taughtAgain')
          : t('session.practiceComplete');
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <PracticeSession
          key={view.key}
          pages={view.pages}
          lessonOf={() => lesson.id}
          lang={lang}
          targetLang={lesson.targetLang}
          calm={lesson.study}
          courseId={courseId}
          teachFor={(itemId) => taught?.get(itemId)}
          resultTitle={title}
          resultText={t('session.inReviews')}
          // Reaching the end is what counts; closing early does not.
          onFinished={() => {
            if (!completes) return;
            markLessonCompleted(lesson.id).then(
              (moved) => {
                setStep(moved);
                setReload((n) => n + 1);
              },
              (reason: unknown) => setAiError(reason instanceof Error ? reason.message : String(reason)),
            );
          }}
          resultFooter={
            <>
              {step && <CourseStepBar step={step} />}
              {aiError && <ThemedText style={{ color: theme.danger }}>{aiError}</ThemedText>}
              {completes && !lesson.completed ? (
                <Button
                  title={t('lesson.backToCourse')}
                  tone="success"
                  onPress={() => router.dismissTo(`/courses/${courseId}`)}
                />
              ) : (
                <Button title={t('common.continue')} tone="success" onPress={closeRun} enterKey />
              )}
            </>
          }
          onClose={closeRun}
        />
      </>
    );
  }

  const busy = working !== null;
  return (
    <Screen>
      <Stack.Screen options={{ title: '', headerShown: true }} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}

      <View style={[styles.hero, { backgroundColor: theme.hero }, raised(theme.hero)]}>
        <ThemedText type="small" style={{ color: theme.onHero }}>
          {t('lesson.number', { n: lesson.position })}
          {lesson.completed ? ` · ${t('lesson.done')}` : ''}
        </ThemedText>
        <ThemedText style={[styles.title, { color: theme.onHero }]}>{lesson.title}</ThemedText>
      </View>

      {working && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {working === 'prepare'
            ? t('lesson.preparing')
            : working === 'regenerate'
              ? t('lesson.regenerating')
              : t('lesson.writing')}
        </ThemedText>
      )}
      {aiError && <ThemedText style={{ color: theme.danger }}>{aiError}</ThemedText>}

      <Button
        title={
          lesson.completed
            ? t('lesson.practiseAgain')
            : lesson.learned
              ? t('step.practise')
              : lesson.started
                ? t('step.learn')
                : t('step.start')
        }
        onPress={() => start(lesson)}
        busy={working === 'prepare' || (working === 'extra' && lesson.completed)}
        disabled={busy}
      />

      {lesson.started && (
        <View style={styles.extras}>
          <Pressable
            onPress={() => open(lesson, 'teach')}
            disabled={busy}
            accessibilityRole="button"
            hitSlop={Spacing.two}
            style={({ pressed }) => (pressed || busy) && styles.dimmed}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              💡 {t('session.teachAgain')}
            </ThemedText>
          </Pressable>
          <Pressable
            onPress={() => extra(lesson)}
            disabled={busy}
            accessibilityRole="button"
            hitSlop={Spacing.two}
            style={({ pressed }) => (pressed || busy) && styles.dimmed}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              ➕ {t('lesson.extra')}
            </ThemedText>
          </Pressable>
          <Pressable
            onPress={() => setRegen(regen === 'ask' ? null : 'ask')}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ expanded: regen === 'ask' }}
            hitSlop={Spacing.two}
            style={({ pressed }) => (pressed || busy) && styles.dimmed}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              ↻ {t('lesson.regenerate')}
            </ThemedText>
          </Pressable>
        </View>
      )}
      {regen === 'ask' && !busy && (
        <ThemedView type="backgroundElement" style={styles.ask}>
          <ThemedText type="small">{t('lesson.regenerateAsk')}</ThemedText>
          <View style={styles.askButtons}>
            <View style={styles.grow}>
              <Button title={t('common.cancel')} variant="secondary" size="small" onPress={() => setRegen(null)} />
            </View>
            <View style={styles.grow}>
              <Button title={t('lesson.regenerateYes')} size="small" onPress={() => regenerate(lesson)} />
            </View>
          </View>
        </ThemedView>
      )}
      {regen === 'done' && (
        <ThemedText type="small" style={[styles.center, { color: theme.success }]}>
          ✓ {t('lesson.regenerated')}
        </ThemedText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    padding: Spacing.four,
    borderRadius: Radius.sheet,
    gap: Spacing.two,
    minHeight: 180,
    justifyContent: 'flex-end',
  },
  title: { fontSize: 30, lineHeight: 40, fontWeight: 700 },
  center: { textAlign: 'center' },
  extras: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: Spacing.four,
    rowGap: Spacing.two,
    marginTop: Spacing.two,
  },
  ask: { borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.three },
  askButtons: { flexDirection: 'row', gap: Spacing.two },
  grow: { flex: 1 },
  dimmed: { opacity: 0.6 },
});
