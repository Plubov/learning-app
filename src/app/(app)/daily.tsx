import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { FlashcardSession, type FlashcardResult } from '@/components/flashcard-session';
import { useHideTabBar } from '@/components/floating-tab-bar';
import { Screen } from '@/components/screen';
import { CourseStepBar } from '@/components/session/course-step';
import { PracticeSession } from '@/components/session/practice-session';
import { SessionLayout } from '@/components/session/session-layout';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useSoundSetting } from '@/hooks/use-sound-setting';
import { useTheme, useTokens } from '@/hooks/use-theme';
import {
  loadHomeCourses,
  loadLessonDetail,
  loadReviewData,
  markLessonCompleted,
  type CourseStep,
  markReviewDone,
} from '@/lib/courses';
import { dailyPlan, type DailyPart, type DailyPlan } from '@/lib/daily-session';
import { withFreeTalk } from '@/lib/exercise-mix';
import { useT } from '@/lib/i18n';
import type { FlowPage, TeachUnit } from '@/lib/lesson-flow';
import { buildLessonRun, lessonLang, reviewStopRun, startMode, teachUnits } from '@/lib/lesson-run';
import { withTimeout } from '@/lib/network';
import { loadSessionCardsOrKept } from '@/lib/session-cards';
import { ensureLessonPrepared, preloadLessonAfter } from '@/lib/lesson-preload';

/** The lesson part, ready to run. */
type LessonPart = {
  pages: FlowPage[];
  lessonOf: (itemId: string) => string | undefined;
  lang: string | null;
  targetLang: string | null;
  calm: boolean;
  /** For tapping a word for its translation. */
  courseId: string;
  teachFor?: (itemId: string) => TeachUnit | undefined;
  /** Records that the lesson (or review stop) was finished; a lesson gives the course's progress step. */
  finish: () => Promise<CourseStep | void>;
};

type PartState =
  { status: 'loading' } | { status: 'ready'; part: LessonPart } | { status: 'failed'; message: string };

type Phase = 'cards' | 'between' | 'lesson';

/** The error when the lesson part has nothing to run (shown translated). */
const NOTHING = 'nothing-to-run';

/**
 * Loads the lesson part; the first time a lesson is opened its content is
 * written by AI first (prepareLesson), which takes a while, so this starts
 * as soon as the session opens and runs during the flashcards.
 */
async function loadPart(part: DailyPart): Promise<LessonPart> {
  if (part.kind === 'stop') {
    const data = await loadReviewData(part.courseId, part.afterId);
    const run = reviewStopRun(data);
    if (run.pages.length === 0) throw new Error(NOTHING);
    return {
      // One conversation turn of the daily session is answered freely.
      pages: withFreeTalk(run.pages),
      lessonOf: (itemId) => run.lessonOf.get(itemId),
      lang: data.lang,
      targetLang: data.targetLang,
      calm: data.study,
      courseId: part.courseId,
      finish: () => markReviewDone(part.afterId),
    };
  }
  let lesson = await loadLessonDetail(part.lessonId);
  if (!lesson.started) {
    // Waits for a preload that is already writing it.
    await ensureLessonPrepared(lesson.id);
    lesson = await loadLessonDetail(lesson.id);
  }
  // The course's next lesson is written meanwhile, for the next session.
  preloadLessonAfter(part.courseId, lesson.position);
  const explanation = lesson.explanation;
  // An older lesson without practice written yet has nothing to run here;
  // its own screen asks AI for exercises.
  if (!explanation) throw new Error(NOTHING);
  const source = { ...lesson, explanation };
  const pages = buildLessonRun(source, startMode(lesson));
  if (pages.length === 0) throw new Error(NOTHING);
  const taught = teachUnits(source);
  const lessonId = lesson.id;
  return {
    pages: withFreeTalk(pages),
    lessonOf: () => lessonId,
    lang: lessonLang(explanation),
    targetLang: lesson.targetLang,
    calm: lesson.study,
    courseId: part.courseId,
    teachFor: (itemId) => taught.get(itemId),
    finish: () => markLessonCompleted(lessonId),
  };
}

/** How long the plan may take on a weak connection before the flashcards start from the phone. */
const PLAN_MS = 12000;

/**
 * The daily session (Home's big button): one study block of about 10 to 15
 * minutes. First a few due flashcards, then the next lesson of the current
 * course (or its review stop), with a short page in between; one result
 * page at the end. See daily-session.ts for what goes in.
 */
export default function DailySessionScreen() {
  const { t } = useT();
  const theme = useTheme();
  useHideTabBar();
  const [plan, setPlan] = useState<DailyPlan | null | undefined>(undefined); // undefined = loading
  const [phase, setPhase] = useState<Phase>('cards');
  const [cards, setCards] = useState<FlashcardResult>({ done: 0, points: 0, goalReached: false });
  const [part, setPart] = useState<PartState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0); // increased by "Try again"
  const [saveError, setSaveError] = useState<string | null>(null);
  const [step, setStep] = useState<CourseStep | null>(null);

  useEffect(() => {
    let active = true;
    withTimeout(Promise.all([loadHomeCourses(), loadSessionCardsOrKept(0)]), PLAN_MS).then(
      ([courses, today]) => {
        if (!active) return;
        const next = dailyPlan(courses, today.cards.length);
        setPlan(next);
        if (next && next.cards === 0) setPhase('between');
      },
      // Without a connection: today's flashcards from this phone (the
      // lesson part needs the connection).
      () => active && setPlan({ cards: 1, limit: undefined, part: null, minutes: 1 }),
    );
    return () => {
      active = false;
    };
  }, []);

  const lessonPart = plan?.part ?? null;
  useEffect(() => {
    if (!lessonPart) return;
    let active = true;
    loadPart(lessonPart).then(
      (ready) => active && setPart({ status: 'ready', part: ready }),
      (reason: unknown) =>
        active &&
        setPart({ status: 'failed', message: reason instanceof Error ? reason.message : String(reason) }),
    );
    return () => {
      active = false;
    };
  }, [lessonPart, attempt]);

  const cardsDone = useCallback((result: FlashcardResult) => {
    setCards(result);
    setPhase('between');
  }, []);

  if (plan === undefined || plan === null) {
    return (
      <Screen>
        {plan === undefined && (
          <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>
        )}
        {plan === null && <ThemedText themeColor="textSecondary">{t('daily.nothing')}</ThemedText>}
        <Button title={t('common.back')} variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  // Without a lesson, the daily session is today's flashcards with their own end page.
  if (!plan.part) return <FlashcardSession />;

  if (phase === 'cards') {
    return <FlashcardSession limit={plan.limit} onDone={cardsDone} label={t('daily.partCards')} />;
  }

  // The lesson part is full screen, like a lesson on its own (it has its own ✕).
  const fullScreen = <Stack.Screen options={{ headerShown: false }} />;
  if (phase === 'between' || part.status !== 'ready') {
    return (
      <>
        {fullScreen}
        <Between
          plan={plan}
          part={part}
          cards={cards}
          onStart={() => setPhase('lesson')}
          onRetry={() => {
            setPart({ status: 'loading' });
            setAttempt((n) => n + 1);
          }}
        />
      </>
    );
  }

  const ready = part.part;
  return (
    <>
      {fullScreen}
      <PracticeSession
        pages={ready.pages}
        lessonOf={ready.lessonOf}
        lang={ready.lang}
        targetLang={ready.targetLang}
        calm={ready.calm}
        courseId={ready.courseId}
        teachFor={ready.teachFor}
        // A goal reached in the flashcards is celebrated after the lesson.
        goalReachedBefore={cards.goalReached}
        resultTitle={t('daily.done')}
        resultText={t('session.inReviews')}
        onFinished={() => {
          ready
            .finish()
            .then((moved) => moved && setStep(moved))
            .catch((reason: unknown) =>
              setSaveError(reason instanceof Error ? reason.message : String(reason)),
            );
        }}
        resultFooter={
          <>
            {step && <CourseStepBar step={step} />}
            {cards.done > 0 && (
              <ThemedText themeColor="textSecondary" style={styles.note}>
                🃏 {t('daily.doneCards', { n: cards.done, points: cards.points })}
              </ThemedText>
            )}
            {saveError && <ThemedText style={{ color: theme.danger }}>{saveError}</ThemedText>}
            <Button title={t('common.continue')} tone="success" onPress={() => router.back()} enterKey />
          </>
        }
        onClose={() => router.back()}
      />
    </>
  );
}

/**
 * The page between the flashcards and the lesson: what comes next, and a
 * button that starts it as soon as it is ready. If the lesson could not be
 * prepared, the learner can try again or end with the flashcards done.
 */
function Between({
  plan,
  part,
  cards,
  onStart,
  onRetry,
}: {
  plan: DailyPlan;
  part: PartState;
  cards: FlashcardResult;
  onStart: () => void;
  onRetry: () => void;
}) {
  const { t } = useT();
  const theme = useTheme();
  const { cardShadow } = useTokens();
  const { sound, toggleSound } = useSoundSetting();
  const next = plan.part;
  if (!next) return null;
  const title =
    next.kind === 'stop'
      ? `${t('stop.title')}: ${t('stop.lessons', { n: next.upTo })}`
      : t('common.lessonTitle', { n: next.position, title: next.title });

  return (
    <SessionLayout
      progress={plan.cards > 0 ? 0.5 : 0}
      sound={sound}
      onToggleSound={toggleSound}
      onClose={() => router.back()}
      footer={
        part.status === 'failed' ? (
          <View style={styles.buttons}>
            <Button title={t('daily.retry')} onPress={onRetry} />
            <Button title={t('daily.endHere')} variant="secondary" onPress={() => router.back()} />
          </View>
        ) : (
          <Button title={t('daily.startLesson')} onPress={onStart} busy={part.status === 'loading'} />
        )
      }>
      <View style={styles.center}>
        {cards.done > 0 && (
          <ThemedText style={[styles.cheer, { color: theme.success }]}>
            ✓ {t('daily.cardsDone', { n: cards.done })}
          </ThemedText>
        )}
        <ThemedView type="backgroundElement" style={[styles.card, cardShadow]}>
          <ThemedText type="small" themeColor="textSecondary">
            {plan.cards > 0 ? t('daily.partLesson') : t('daily.yourLesson')}
          </ThemedText>
          <View style={styles.iconRow}>
            <AppIcon name={next.kind === 'stop' ? 'review' : 'lesson'} size={28} />
            <ThemedText style={[styles.title, styles.shrink]}>{title}</ThemedText>
          </View>
          <ThemedText themeColor="textSecondary">{next.courseTitle}</ThemedText>
        </ThemedView>
        {part.status === 'loading' && (
          <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
            {t('lesson.preparing')}
          </ThemedText>
        )}
        {part.status === 'failed' && (
          <ThemedText style={[styles.note, { color: theme.danger }]}>
            {part.message === NOTHING ? t('daily.nothingInLesson') : part.message}
          </ThemedText>
        )}
      </View>
    </SessionLayout>
  );
}

const styles = StyleSheet.create({
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  shrink: { flexShrink: 1 },
  center: { flex: 1, justifyContent: 'center', gap: Spacing.three, paddingVertical: Spacing.four },
  cheer: { textAlign: 'center', fontWeight: 700, fontSize: 18, lineHeight: 26 },
  card: { borderRadius: Radius.sheet, padding: Spacing.four, gap: Spacing.two, alignItems: 'center' },
  title: { fontSize: 24, lineHeight: 32, fontWeight: 700, textAlign: 'center' },
  note: { textAlign: 'center' },
  buttons: { gap: Spacing.two },
});
