import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Vibration, View } from 'react-native';

import { Button } from '@/components/button';
import {
  GapExercise,
  ShortAnswerExercise,
  TalkExercise,
  TranslateExercise,
} from '@/components/session/active-exercises';
import { Confetti } from '@/components/session/confetti';
import { BuildExercise, ChoiceExercise, ClozeExercise, MatchExercise } from '@/components/session/exercises';
import { FeedbackBar } from '@/components/session/feedback-bar';
import { GoalTransition } from '@/components/session/goal-transition';
import { Appear, usePop } from '@/components/session/motion';
import { ResultSummary } from '@/components/session/result-summary';
import { ComboChip, PointsBadge, type Lucky } from '@/components/session/rewards';
import { checkAchievements } from '@/lib/achievements';
import { endowedProgress } from '@/lib/endowed';
import { SessionLayout } from '@/components/session/session-layout';
import { GlossProvider, TapParts, TapText } from '@/components/session/tap-text';
import { PhaseCard, TeachCard } from '@/components/session/teach-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PressScale } from '@/components/press-scale';
import { Spacing } from '@/constants/theme';
import { useSoundSetting } from '@/hooks/use-sound-setting';
import { useTheme } from '@/hooks/use-theme';
import { checkAnswer } from '@/lib/ai';
import { getDeviceId } from '@/lib/device-id';
import { filledGap, praise, typedRight, type Exercise, type MatchPair } from '@/lib/exercises';
import { fewerTyped } from '@/lib/exercise-mix';
import { sessionSentences, type SentenceGloss } from '@/lib/glosses';
import { useT } from '@/lib/i18n';
import { exampleSpeech, speechForPage, type FlowPage, type TeachUnit } from '@/lib/lesson-flow';
import { playSound } from '@/lib/sounds';
import { speakSegments, stopSpeaking } from '@/lib/speech';
import { targetSpeech } from '@/lib/speech-text';
import { supabase } from '@/lib/supabase';
import { cleanText } from '@/lib/text';
import { deviceTimeZone } from '@/lib/time-zone';

/** An item shown on the "words" page. */
export type PracticeWord = { id: string; term: string; meaning: string };

type Props = {
  pages: FlowPage[];
  /**
   * The lesson an item belongs to, for the learning record (reviews mix
   * lessons); null for an item the learner added. Undefined: the answer is
   * not stored (the design preview).
   */
  lessonOf: (itemId: string) => string | null | undefined;
  /** The learner's language; null when unknown. */
  lang: string | null;
  /** The language being learned; null for other subjects. */
  targetLang: string | null;
  /** Read in the calm voice (study courses) instead of the lively one. */
  calm?: boolean;
  /**
   * The course, for word translations: in a Korean course a word can be
   * tapped to see what it means in its sentence. Not set: no translations.
   */
  courseId?: string;
  /** Fixed word translations instead of the course's (the design preview). */
  glossSample?: ReadonlyMap<string, SentenceGloss['words']>;
  /**
   * How an item was taught, for "Teach me again" on its exercises. Without
   * it (or when it returns nothing) the link is not offered.
   */
  teachFor?: (itemId: string) => TeachUnit | undefined;
  /** The headline of the result page ("Lesson complete!"). */
  resultTitle: string;
  /** The line under it when not everything was right at the first try. */
  resultText: string;
  /** Called once when the last page is done, before the result page shows. */
  onFinished: () => void;
  /**
   * The daily goal was already reached before this session started (in the
   * daily session's flashcards): it is celebrated at the end of this one.
   */
  goalReachedBefore?: boolean;
  /** The buttons (and any message) at the bottom of the result page. */
  resultFooter: ReactNode;
  onClose: () => void;
};

/** What record_quiz_answer returns (see the points migration). */
/** What record_quiz_answer returns; `bonus`: lucky extra rubies (usually 0; missing from older servers). */
type AnswerResult = { points: number; goal_reached: boolean; bonus?: number };

type Verdict = {
  correct: boolean;
  title: string;
  answer?: string;
  explanation?: string;
};

/** An answer not yet stored: it is stored when the learner moves on, so "I was right" can still change it. */
type Pending = {
  itemId: string;
  correct: boolean;
  kind: Exercise['kind'];
  value: string;
  spoken: boolean;
  durationMs: number;
  /** A word was tapped for its translation before answering. */
  hinted: boolean;
  /** The AI judged it (the app's own comparison did not match it). */
  checked?: 'ai';
};

/** Typed answers the learner may overrule: another wording can be right too. */
const OVERRULABLE: Exercise['kind'][] = ['gap', 'translate', 'typed'];
/** Answers made by the learner (stored as type 'text'), not picked from options. */
const TYPED_KINDS: Exercise['kind'][] = [...OVERRULABLE, 'build', 'talk'];

/**
 * A session, one page at a time, used for lessons, practice and reviews:
 * new items, introduction cards and the recap are read and passed with
 * "Continue"; exercises get feedback with sound, a combo counter for answers
 * right in a row, and points. An exercise answered wrongly comes back once
 * at the end (not in the final test). The session ends with a result page
 * and confetti.
 *
 * Every answer is appended to the learning record (review_events, through
 * record_quiz_answer) as structured data, so it counts towards proficiency
 * and the daily goal, and earns points by the kind of exercise (decided in
 * the database). It is stored when the learner moves on: until then, a
 * typed answer the app did not accept can be marked "I was right".
 */
export function PracticeSession({
  pages,
  lessonOf,
  lang,
  targetLang,
  calm,
  courseId,
  glossSample,
  teachFor,
  resultTitle,
  resultText,
  onFinished,
  goalReachedBefore = false,
  resultFooter,
  onClose,
}: Props) {
  const theme = useTheme();
  const { t } = useT();
  const { sound, toggleSound } = useSoundSetting();
  // At most one sentence to type; the other translations are built from word tiles.
  const [queue, setQueue] = useState<FlowPage[]>(() => fewerTyped(pages));
  const [index, setIndex] = useState(0);
  const [given, setGiven] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [firstTry, setFirstTry] = useState(0); // exercises right at the first attempt
  const [testRight, setTestRight] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [points, setPoints] = useState(0); // earned in this session
  const [lucky, setLucky] = useState<Lucky | null>(null); // the last lucky answer
  // The daily goal was reached: noted only, and celebrated with a page of its
  // own after the last exercise (GoalTransition), never in the middle.
  const [goalReached, setGoalReached] = useState(goalReachedBefore);
  const [goalShown, setGoalShown] = useState(false);
  // Stable function, so the running transition is not restarted on re-render.
  const endGoal = useCallback(() => setGoalShown(true), []);
  // When the current page appeared, for the answer time.
  const [shownAt, setShownAt] = useState(() => new Date().getTime());
  const pending = useRef<Pending | null>(null);
  const finishing = useRef(false);
  // A word of this page was tapped for its translation.
  const hinted = useRef(false);
  // An answer is being checked by AI (the app's own comparison did not match it).
  const [checking, setChecking] = useState(false);
  // The page an AI verdict belongs to: one arriving after moving on is dropped.
  const shownPage = useRef(0);
  // The Korean sentences of the session, translated together on the first tap.
  const sentences = useMemo(() => sessionSentences(pages), [pages]);
  const glosses = targetLang === 'ko' && (courseId !== undefined || glossSample !== undefined);
  // Changes whenever another page shows (also when "Teach me again" puts one in front).
  const [pageKey, setPageKey] = useState(0);
  const { scale, pop } = usePop();

  const page = queue[index];
  const last = index === queue.length - 1;
  const exercise = page.kind === 'exercise' ? page.exercise : null;
  const inTest = page.kind === 'exercise' && page.test === true;
  const exerciseCount = pages.filter((p) => p.kind === 'exercise').length;
  const testCount = pages.filter((p) => p.kind === 'exercise' && p.test).length;
  const korean = targetLang === 'ko';
  /** The Korean keyboard only when the answer is written in Hangul. */
  const typesKorean = (answer: string) => korean && /[ㄱ-ㆎ가-힣]/.test(answer);

  /** Reads only what is in the language being learned (never a translation). */
  function speakTarget(text: string) {
    if (!targetLang) return;
    const spoken = targetSpeech(text, targetLang);
    if (spoken !== '') speakSegments([{ text: spoken, lang: targetLang, slow: true }]);
  }

  /** A word tapped for its translation: it is read, and noted as a hint for the answer. */
  function tapWord(word: string) {
    hinted.current = true;
    if (sound) speakTarget(word);
  }

  /** A word of the list: the term in a language course, otherwise term and meaning. */
  function speakWord(word: PracticeWord) {
    if (targetLang) speakTarget(word.term);
    else if (lang) speakSegments([{ text: `${word.term}: ${word.meaning}`, lang, calm }]);
  }

  /** What a lesson page says (cards, items, recap), each stretch in its language's voice. */
  /** The example of an introduction page, when the learner taps it. */
  function speakExample(unit: TeachUnit) {
    if (!unit.example) return;
    stopSpeaking();
    speakSegments(
      exampleSpeech(unit.example, lang, targetLang).map((segment) => ({
        ...segment,
        slow: segment.lang === targetLang,
        calm,
      })),
    );
  }

  function speakPage() {
    speakSegments(
      speechForPage(page, lang, targetLang).map((segment) => ({
        ...segment,
        slow: segment.lang === targetLang,
        calm,
      })),
    );
  }

  /** Stores the answer waiting to be stored, if any. */
  async function flush() {
    const answer = pending.current;
    pending.current = null;
    if (!answer) return;
    const lessonId = lessonOf(answer.itemId);
    if (lessonId === undefined) return;
    const { data, error } = await supabase.rpc('record_quiz_answer', {
      // Null is allowed (an item without a lesson), but the generated types
      // mark every parameter without a default as not null.
      p_lesson_id: lessonId as string,
      p_item_id: answer.itemId,
      p_correct: answer.correct,
      p_response: {
        type: answer.spoken ? 'speech' : TYPED_KINDS.includes(answer.kind) ? 'text' : 'choice',
        value: cleanText(answer.value),
        exercise: answer.kind,
        ...(answer.hinted ? { hinted: true } : {}),
        ...(answer.checked ? { checked: answer.checked } : {}),
      },
      p_reviewed_at: new Date().toISOString(),
      p_duration_ms: answer.durationMs,
      p_device_id: await getDeviceId(),
      p_time_zone: deviceTimeZone(),
    });
    // jsonb arrives typed only as "Json"; its shape is fixed by the migration.
    const result = data as unknown as AnswerResult | null;
    if (result) {
      // Added to the latest value: answers to pairs can arrive close together.
      setPoints((sum) => sum + result.points);
      const bonus = result.bonus ?? 0;
      if (bonus > 0) {
        setLucky((last) => ({ id: (last?.id ?? 0) + 1, amount: bonus }));
        Vibration.vibrate([0, 25, 50, 25, 50, 40]);
      }
      if (result.goal_reached) setGoalReached(true);
    }
    setSaveError(error ? t('session.saveError', { message: error.message }) : null);
  }

  useEffect(
    () => () => {
      stopSpeaking();
    },
    [],
  );

  useEffect(() => {
    hinted.current = false;
    shownPage.current = pageKey;
  }, [pageKey]);

  // What is heard when a page appears.
  useEffect(() => {
    if (!sound || finished) return;
    if (page.kind === 'exercise') {
      const shown = page.exercise;
      if (shown.kind === 'listen') speakTarget(shown.term);
      else if (shown.kind === 'talk') speakTarget(shown.line);
      // A prompt in the language being learned is read; one in the learner's language is not.
      else if (
        shown.kind === 'choice' ||
        shown.kind === 'build' ||
        shown.kind === 'cloze' ||
        shown.kind === 'translate'
      ) {
        speakTarget(shown.prompt);
      }
    } else if (page.kind !== 'words' && page.kind !== 'phase') {
      // The word list is not read out: it is a look back, heard by tapping a word.
      speakPage();
    }
    // Speaks when a new page appears or sound is switched on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey, sound, finished]);

  /** Sound, vibration and score for a finished exercise. */
  function settle(correct: boolean, result: Verdict) {
    if (sound) playSound(correct ? 'correct' : 'wrong');
    if (!correct) Vibration.vibrate(60);
    const nextStreak = correct ? streak + 1 : 0;
    setStreak(nextStreak);
    setBestStreak(Math.max(bestStreak, nextStreak));
    // A translation looked up does not count as right at the first try.
    if (correct && page.kind === 'exercise' && !page.retry && !hinted.current) setFirstTry(firstTry + 1);
    if (correct && inTest) setTestRight(testRight + 1);
    setVerdict({
      ...result,
      title:
        correct && nextStreak >= 3
          ? t('feedback.inARow', { title: result.title, n: nextStreak })
          : result.title,
    });
  }

  /** The right answer, as shown after a wrong one. */
  function rightAnswer(shown: Exercise): string | undefined {
    if (shown.kind === 'match') return undefined;
    if (shown.kind === 'talk') return shown.answers[0];
    if (shown.kind === 'gap') return filledGap(shown.prompt, shown.answer);
    return shown.answer;
  }

  /**
   * An answer to a conversation turn or a typed translation that the app
   * could not match with its model answers is checked by AI before the
   * verdict (other wordings can be right too). Without a course, or when
   * the check fails, the app's own verdict stands.
   */
  function judge(value: string, correct: boolean, spoken = false) {
    if (!exercise || verdict || checking) return;
    const checkable = exercise.kind === 'talk' || exercise.kind === 'translate';
    if (correct || !checkable || !courseId || value.trim() === '') {
      answer(value, correct, spoken);
      return;
    }
    const shown = exercise;
    const page = pageKey;
    setGiven(value);
    setChecking(true);
    checkAnswer(courseId, {
      kind: shown.kind,
      prompt: shown.kind === 'talk' ? shown.line : shown.prompt,
      scenario: shown.kind === 'talk' ? shown.scenario : '',
      hint: shown.kind === 'talk' ? shown.hint : '',
      free: shown.kind === 'talk' && shown.free === true,
      answers: shown.kind === 'talk' ? shown.answers : [shown.answer, ...shown.alternatives],
      given: value,
    }).then(
      (result) => {
        setChecking(false);
        if (shownPage.current !== page) return;
        answer(value, result.correct, spoken, result.feedback);
      },
      () => {
        setChecking(false);
        if (shownPage.current !== page) return;
        answer(value, false, spoken);
      },
    );
  }

  /** @param aiFeedback the AI's comment when it judged the answer. */
  function answer(value: string, correct: boolean, spoken = false, aiFeedback?: string) {
    if (!exercise || exercise.kind === 'match' || verdict) return;
    setGiven(value);
    pending.current = {
      itemId: exercise.itemId,
      correct,
      kind: exercise.kind,
      value,
      spoken,
      durationMs: new Date().getTime() - shownAt,
      hinted: hinted.current,
      ...(aiFeedback !== undefined ? { checked: 'ai' as const } : {}),
    };
    // In the test, and in a conversation, a wrong answer does not come back.
    const comesBack =
      !correct && page.kind === 'exercise' && !page.retry && !inTest && exercise.kind !== 'talk';
    if (comesBack) {
      // At the end of the current part: before the final test, if one follows.
      const test = queue.findIndex((p, i) => i > index && p.kind === 'phase' && p.phase === 'test');
      const at = test === -1 ? queue.length : test;
      setQueue([...queue.slice(0, at), { kind: 'exercise', exercise, retry: true }, ...queue.slice(at)]);
    }
    settle(correct, {
      correct,
      title: t(correct ? praise() : comesBack ? 'feedback.comesBack' : 'feedback.notQuite'),
      answer: correct ? undefined : rightAnswer(exercise),
      explanation: aiFeedback
        ? aiFeedback
        : exercise.kind === 'listen' || exercise.kind === 'talk' || exercise.explanation === ''
          ? undefined
          : exercise.explanation,
    });
    // Hearing the right answer once more helps it stick.
    if (sound) {
      if (exercise.kind === 'listen') speakTarget(exercise.term);
      else if (exercise.kind === 'cloze' || exercise.kind === 'gap')
        speakTarget(filledGap(exercise.prompt, exercise.answer));
      else if (exercise.kind === 'talk') {
        if (!correct) speakTarget(exercise.answers[0]);
      } else if (exercise.kind !== 'choice') speakTarget(exercise.answer);
    }
  }

  /** A typed answer the app did not accept, marked right by the learner. */
  function overrule() {
    if (!exercise || !pending.current || pending.current.correct) return;
    pending.current = { ...pending.current, correct: true };
    // It no longer comes back at the end.
    setQueue((current) =>
      current.filter((p, i) => !(i > index && p.kind === 'exercise' && p.retry && p.exercise === exercise)),
    );
    const nextStreak = streak + 1;
    setStreak(nextStreak);
    setBestStreak(Math.max(bestStreak, nextStreak));
    if (page.kind === 'exercise' && !page.retry && !pending.current.hinted) setFirstTry(firstTry + 1);
    if (inTest) setTestRight(testRight + 1);
    setVerdict({ correct: true, title: t('feedback.overruled') });
  }

  /**
   * Shows how the exercise's item was taught, right now; the exercise
   * follows again after it (or, once answered wrongly, at the end as usual).
   */
  function teachAgain() {
    if (!exercise || exercise.kind === 'match') return;
    const unit = teachFor?.(exercise.itemId);
    if (!unit) return;
    stopSpeaking();
    const teach: FlowPage = { kind: 'teach', unit };
    if (verdict) {
      flush();
      setQueue([...queue.slice(0, index + 1), teach, ...queue.slice(index + 1)]);
      go(index + 1);
    } else {
      // Not answered yet: the lesson card first, then this exercise.
      setQueue([...queue.slice(0, index), teach, ...queue.slice(index)]);
      setGiven(null);
      setShownAt(new Date().getTime());
      setPageKey((key) => key + 1);
    }
  }

  function pairTried(pair: MatchPair, meaning: string, correct: boolean) {
    // Pairs are stored at once: there is nothing to overrule.
    pending.current = {
      itemId: pair.itemId,
      correct,
      kind: 'match',
      value: meaning,
      spoken: false,
      durationMs: new Date().getTime() - shownAt,
      hinted: hinted.current,
    };
    flush();
    if (sound) playSound(correct ? 'correct' : 'wrong');
    if (!correct) Vibration.vibrate(60);
  }

  function pairsDone(mistakes: number) {
    const correct = mistakes === 0;
    // The pairs already made their sounds; only the score is settled here.
    const nextStreak = correct ? streak + 1 : 0;
    setStreak(nextStreak);
    setBestStreak(Math.max(bestStreak, nextStreak));
    if (correct && !hinted.current) setFirstTry(firstTry + 1);
    setVerdict({
      correct: true,
      title: correct ? t('feedback.allPairs') : t('feedback.pairsSlips', { n: mistakes }),
    });
  }

  function go(to: number) {
    stopSpeaking();
    setIndex(to);
    setPageKey((key) => key + 1);
    setGiven(null);
    setVerdict(null);
    setShownAt(new Date().getTime());
  }

  function next() {
    const saved = flush();
    if (last) {
      stopSpeaking();
      // The last answer may reach the daily goal: wait for it (briefly), so
      // its page comes before the result instead of over it.
      Promise.race([saved, new Promise((resolve) => setTimeout(resolve, 1500))]).finally(finish);
      return;
    }
    go(index + 1);
  }

  /** Ends the session once (a second tap while the last answer saves does nothing). */
  function finish() {
    if (finishing.current) return;
    finishing.current = true;
    setFinished(true);
    if (sound) playSound('complete');
    Vibration.vibrate([0, 60, 80, 60]);
    pop();
    onFinished();
    // Answers just saved may have reached a milestone.
    checkAchievements();
  }

  function close() {
    flush();
    onClose();
  }

  if (finished && goalReached && !goalShown) {
    return (
      <View style={styles.fill}>
        <GoalTransition onDone={endGoal} />
      </View>
    );
  }

  if (finished) {
    const perfect = exerciseCount > 0 && firstTry === exerciseCount;
    const stats = [
      ...(testCount > 0
        ? [{ value: `${testRight}/${testCount}`, label: t('session.test') }]
        : exerciseCount > 0
          ? [
              {
                value: `${firstTry}/${exerciseCount}`,
                label: t('session.firstTry'),
              },
            ]
          : []),
      { value: String(bestStreak), label: t('session.bestStreak'), icon: 'streak' as const },
      { value: String(points), label: t('session.points'), icon: 'ruby' as const },
    ];
    return (
      <View style={styles.fill}>
        <SessionLayout
          progress={1}
          sound={sound}
          onToggleSound={toggleSound}
          onClose={close}
          footer={resultFooter}>
          <ResultSummary
            perfect={perfect}
            title={resultTitle}
            text={perfect ? t('session.allRight') : resultText}
            stats={stats}
            scale={scale}
          />
        </SessionLayout>
        <Confetti />
      </View>
    );
  }

  // "Teach me again": not in the test (it is a test) and not for pairs or a conversation.
  const canTeach =
    exercise !== null &&
    exercise.kind !== 'match' &&
    exercise.kind !== 'talk' &&
    !inTest &&
    teachFor?.(exercise.itemId) !== undefined;
  const teachLink = canTeach && (
    <PressScale onPress={teachAgain} accessibilityRole="button" hitSlop={Spacing.two} style={styles.smallLink}>
      <ThemedText type="small" style={{ color: theme.tint }}>
        💡 {t('session.teachAgain')}
      </ThemedText>
    </PressScale>
  );

  // Lesson pages go back one page, as long as the page before is not an exercise.
  const previous = queue[index - 1];
  const canGoBack = page.kind !== 'exercise' && previous !== undefined && previous.kind !== 'exercise';
  let footer = null;
  if (page.kind !== 'exercise') {
    footer = (
      <>
        <Button
          title={
            page.kind === 'words'
              ? t('flow.startPractising')
              : page.kind === 'phase'
                ? t(page.phase === 'test' ? 'flow.startTest' : 'common.continue')
                : last
                  ? t('common.finish')
                  : t('common.continue')
          }
          onPress={next}
          enterKey
        />
        {canGoBack && <Button title={t('common.back')} variant="secondary" onPress={() => go(index - 1)} />}
      </>
    );
  } else if (verdict) {
    const overrulable =
      exercise !== null &&
      !verdict.correct &&
      OVERRULABLE.includes(exercise.kind) &&
      given !== null &&
      given !== '';
    footer = (
      <>
        {saveError && <ThemedText style={{ color: theme.danger }}>{saveError}</ThemedText>}
        <FeedbackBar
          {...verdict}
          buttonTitle={last ? t('common.finish') : t('common.continue')}
          onContinue={next}
          extra={
            (overrulable || (!verdict.correct && teachLink)) && (
              <View style={styles.links}>
                {overrulable && (
                  <PressScale
                    onPress={overrule}
                    accessibilityRole="button"
                    hitSlop={Spacing.two}
                    style={styles.smallLink}>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('feedback.iWasRight')}
                    </ThemedText>
                  </PressScale>
                )}
                {!verdict.correct && teachLink}
              </View>
            )
          }
        />
      </>
    );
  } else if (checking) {
    footer = (
      <ThemedText themeColor="textSecondary" style={styles.checking}>
        {t('session.checking')}
      </ThemedText>
    );
  } else if (teachLink) {
    // Below the exercise, small: the answer is the main thing on the page.
    footer = <View style={styles.links}>{teachLink}</View>;
  }
  const hasSound =
    page.kind !== 'exercise' &&
    page.kind !== 'words' &&
    page.kind !== 'phase' &&
    speechForPage(page, lang, targetLang).length > 0;
  const right = verdict ? verdict.correct : null;

  const body = (
    <View style={styles.fill}>
      <SessionLayout
        progress={endowedProgress(index, queue.length)}
        sound={sound}
        onToggleSound={toggleSound}
        onClose={close}
        footer={footer}>
        <View style={styles.scoreRow}>
          {/* The combo: answers right in a row. */}
          <ComboChip streak={streak} />
          {inTest && (
            <ThemedText type="smallBold" themeColor="textSecondary">
              🏁 {t('session.test')}
            </ThemedText>
          )}
          <View style={styles.points}>
            <PointsBadge points={points} lucky={lucky} />
          </View>
        </View>
        <Appear key={pageKey} style={styles.page}>
          {page.kind === 'phase' && <PhaseCard phase={page.phase} />}
          {page.kind === 'teach' && (
            <TeachCard
              unit={page.unit}
              onListen={hasSound ? speakPage : undefined}
              onExample={
                page.unit.example && exampleSpeech(page.unit.example, lang, targetLang).length > 0
                  ? () => speakExample(page.unit)
                  : undefined
              }
            />
          )}

          {page.kind === 'words' && (
            <>
              <ThemedText style={styles.wordsTitle}>{t('session.wordsTitle')}</ThemedText>
              {(targetLang ?? lang) && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('session.wordsHint')}
                </ThemedText>
              )}
              <View style={styles.words}>
                {page.words.map((word) => (
                  <PressScale
                    key={word.id}
                    onPress={() => speakWord(word)}
                    accessibilityRole="button"
                    accessibilityLabel={`${word.term}: ${word.meaning}`}
                    style={[
                      styles.word,
                      { backgroundColor: theme.backgroundElement },
                    ]}>
                    <ThemedText style={[styles.wordTerm, { color: theme.tint }]}>{word.term}</ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.wordMeaning}>
                      {word.meaning}
                    </ThemedText>
                  </PressScale>
                ))}
              </View>
            </>
          )}

          {page.kind === 'item' && (
            <ThemedText type="smallBold" style={[styles.label, { color: theme.tint }]}>
              {t('flow.new')}
            </ThemedText>
          )}
          {(page.kind === 'step' || page.kind === 'item' || page.kind === 'recap') && (
            <ThemedView type="backgroundElement" style={styles.card}>
              {page.kind === 'step' && (
                <>
                  {page.step.title && <ThemedText style={styles.stepTitle}>{page.step.title}</ThemedText>}
                  <TapParts
                    parts={page.step.parts}
                    style={page.step.title ? styles.stepLine : styles.stepText}
                    targetStyle={[styles.target, { color: theme.tint }]}
                  />
                  {page.step.example && (
                    <View
                      style={[
                        styles.example,
                        {
                          backgroundColor: theme.background,
                          borderLeftColor: theme.tint,
                        },
                      ]}>
                      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.label}>
                        {t('flow.example')}
                      </ThemedText>
                      <TapText text={page.step.example.text} style={styles.exampleText} />
                      {page.step.example.note !== '' && (
                        <ThemedText themeColor="textSecondary">{page.step.example.note}</ThemedText>
                      )}
                    </View>
                  )}
                </>
              )}
              {page.kind === 'item' && (
                <>
                  <ThemedText style={styles.term}>{page.item.term}</ThemedText>
                  <ThemedText style={styles.stepText}>{page.item.meaning}</ThemedText>
                  {page.item.notes && <TapText text={page.item.notes} secondary />}
                </>
              )}
              {page.kind === 'recap' && (
                <>
                  <ThemedText style={styles.recapTitle}>{t('flow.recap')}</ThemedText>
                  {page.keyPoints.map((point) => (
                    <ThemedText key={point} style={styles.point}>
                      • {point}
                    </ThemedText>
                  ))}
                </>
              )}
              {hasSound && (
                <PressScale
                  onPress={speakPage}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.readAloud')}
                  hitSlop={Spacing.two}
                  style={styles.listen}>
                  <ThemedText style={styles.listenIcon}>🔊</ThemedText>
                </PressScale>
              )}
            </ThemedView>
          )}

          {page.kind === 'exercise' && page.retry && (
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              {t('session.onceMore')}
            </ThemedText>
          )}
          {exercise?.kind === 'choice' && (
            <ChoiceExercise
              instruction={t('ex.choose')}
              prompt={exercise.prompt}
              translation={exercise.translation}
              options={exercise.options}
              answer={exercise.answer}
              given={given}
              onAnswer={answer}
            />
          )}
          {exercise?.kind === 'listen' && (
            <ChoiceExercise
              instruction={t('ex.hear')}
              options={exercise.options}
              answer={exercise.answer}
              onListen={() => speakTarget(exercise.term)}
              given={given}
              onAnswer={answer}
            />
          )}
          {exercise?.kind === 'typed' && (
            <ShortAnswerExercise
              key={pageKey}
              prompt={exercise.prompt}
              given={given}
              right={right}
              korean={typesKorean(exercise.answer)}
              onAnswer={(typed) => answer(typed, typedRight(typed, exercise))}
            />
          )}
          {exercise?.kind === 'gap' && (
            <GapExercise
              key={pageKey}
              prompt={exercise.prompt}
              translation={exercise.translation}
              given={given}
              right={right}
              korean={typesKorean(exercise.answer)}
              onAnswer={(typed) => answer(typed, typedRight(typed, exercise))}
            />
          )}
          {exercise?.kind === 'translate' && (
            <TranslateExercise
              key={pageKey}
              prompt={exercise.prompt}
              given={given}
              right={right}
              korean={typesKorean(exercise.answer)}
              onAnswer={(typed) => judge(typed, typedRight(typed, exercise))}
            />
          )}
          {exercise?.kind === 'talk' && targetLang && (
            <TalkExercise
              key={pageKey}
              scenario={exercise.scenario}
              partner={exercise.partner}
              line={exercise.line}
              lineTranslation={exercise.lineTranslation}
              answers={exercise.answers}
              hint={exercise.hint}
              free={exercise.free}
              lang={targetLang}
              given={given}
              right={right}
              korean={korean}
              onReplay={() => speakTarget(exercise.line)}
              onAnswer={(heard, correct, spoken) => judge(heard, correct, spoken)}
            />
          )}
          {exercise?.kind === 'build' && (
            <BuildExercise
              key={pageKey}
              prompt={exercise.prompt}
              tiles={exercise.tiles}
              answer={exercise.answer}
              alternatives={exercise.alternatives}
              given={given}
              onAnswer={answer}
            />
          )}
          {exercise?.kind === 'cloze' && (
            <ClozeExercise
              prompt={exercise.prompt}
              options={exercise.options}
              answer={exercise.answer}
              translation={exercise.translation}
              given={given}
              onAnswer={answer}
            />
          )}
          {exercise?.kind === 'match' && (
            <MatchExercise
              key={pageKey}
              pairs={exercise.pairs}
              meanings={exercise.meanings}
              onPair={pairTried}
              onDone={pairsDone}
            />
          )}
        </Appear>
      </SessionLayout>
    </View>
  );
  if (!glosses) return body;
  return (
    <GlossProvider courseId={courseId} sentences={sentences} sample={glossSample} onTap={tapWord}>
      {body}
    </GlossProvider>
  );
}

const styles = StyleSheet.create({
  checking: { textAlign: 'center' },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  fill: { flex: 1 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  points: { marginLeft: 'auto' },
  page: { gap: Spacing.three },
  label: { textTransform: 'uppercase', letterSpacing: 0.5 },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  smallLink: { paddingVertical: Spacing.one },
  wordsTitle: { fontSize: 26, lineHeight: 34, fontWeight: 700 },
  words: { gap: Spacing.two },
  word: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
  wordTerm: { flex: 1, fontSize: 20, lineHeight: 28, fontWeight: 700 },
  wordMeaning: { flex: 1, textAlign: 'right' },
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.three,
    minHeight: 200,
    justifyContent: 'center',
  },
  stepText: { fontSize: 22, lineHeight: 32 },
  stepTitle: { fontSize: 26, lineHeight: 34, fontWeight: 700 },
  stepLine: { fontSize: 18, lineHeight: 27 },
  example: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
    borderLeftWidth: 4,
    gap: Spacing.one,
  },
  exampleText: { fontSize: 22, lineHeight: 32, fontWeight: 700 },
  target: { fontWeight: 700 },
  term: { fontSize: 36, lineHeight: 48, fontWeight: 700 },
  recapTitle: { fontSize: 20, lineHeight: 28, fontWeight: 700 },
  point: { fontSize: 17, lineHeight: 26 },
  listen: { alignSelf: 'flex-start' },
  listenIcon: { fontSize: 24, lineHeight: 32 },
});
