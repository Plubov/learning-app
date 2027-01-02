import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { FlashcardSession, type FlashcardResult } from '@/components/flashcard-session';
import { useHideTabBar } from '@/components/floating-tab-bar';
import { CourseStepBar } from '@/components/session/course-step';
import { GoalTransition } from '@/components/session/goal-transition';
import { LongSessionResult } from '@/components/session/long-session-result';
import { PracticeSession } from '@/components/session/practice-session';
import { ROUND_TITLES, SessionBreak } from '@/components/session/session-break';
import { ThemedText } from '@/components/themed-text';
import { useFocusTimer } from '@/hooks/use-focus-timer';
import { useTheme } from '@/hooks/use-theme';
import type { CourseStep } from '@/lib/courses';
import { loadFocusProject, type FocusProject } from '@/lib/focus-data';
import { useT } from '@/lib/i18n';
import { SESSION_LENGTHS, type RoundKind } from '@/lib/long-session';
import { CARDS_PER_ROUND, newMemory, nextReadyRound, type Round } from '@/lib/long-session-data';

type Phase = 'break' | 'round' | 'done';

/**
 * A long exercise session on one course (Focus → Continue): rounds of
 * flashcards, the next lesson, weak words, conversations and earlier
 * lessons, with a short break after each, until the chosen time is used up;
 * then a final test and a summary. What comes next is decided in
 * long-session.ts. Answers are recorded as everywhere else; the time is
 * focus time (time away from the app for more than two minutes does not
 * count), so it counts towards the course's goal.
 */
export default function LongSessionScreen() {
  const { courseId, minutes: minutesParam } = useLocalSearchParams<{ courseId: string; minutes?: string }>();
  const minutes = SESSION_LENGTHS.find((n) => n === Number(minutesParam)) ?? 45;
  const { t } = useT();
  const theme = useTheme();
  useHideTabBar();

  const [phase, setPhase] = useState<Phase>('break');
  const [done, setDone] = useState<RoundKind[]>([]);
  const [round, setRound] = useState<Round | null>(null); // null while it is being prepared
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0); // increased by "Try again"
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0); // as of the last break
  const [timeError, setTimeError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [step, setStep] = useState<CourseStep | null>(null);
  // The daily goal was reached in a flashcard round: celebrated after the next round, or at the end.
  const [goalWaiting, setGoalWaiting] = useState(false);
  const [project, setProject] = useState<FocusProject | null>(null);
  const [memory] = useState(newMemory);
  const clock = useRef(0);
  const tick = useCallback((ms: number) => {
    clock.current = ms;
  }, []);

  // The course's times before the session, for the goal on the last page.
  useEffect(() => {
    loadFocusProject(courseId).then(setProject, () => {});
  }, [courseId]);

  // Prepares the next round whenever one was finished.
  useEffect(() => {
    if (done.includes('test')) return;
    let active = true;
    nextReadyRound(courseId, { minutes, elapsedMs: clock.current, done }, memory).then(
      (next) => {
        if (!active) return;
        if (next) setRound(next);
        else if (done.length > 0) finish();
        else setError(t('gym.nothing'));
      },
      (reason: unknown) => active && setError(reason instanceof Error ? reason.message : String(reason)),
    );
    return () => {
      active = false;
    };
    // Runs once per finished round and per "Try again".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, minutes, done, attempt]);

  function start() {
    setRunning(true);
    setPhase('round');
  }

  function finish() {
    setElapsedMs(clock.current);
    setRunning(false);
    setPhase('done');
  }

  function roundDone(kind: RoundKind) {
    setElapsedMs(clock.current);
    setStep(null);
    setSaveError(null);
    setRound(null);
    if (kind === 'test') {
      setDone([...done, kind]);
      finish();
      return;
    }
    setDone([...done, kind]);
    setPhase('break');
  }

  function cardsDone(result: FlashcardResult) {
    if (result.goalReached) setGoalWaiting(true);
    roundDone('cards');
  }

  const close = () => router.back();
  const clockView = (
    <SessionClock courseId={courseId} running={running} onTick={tick} onError={setTimeError} />
  );

  let content;
  if (phase === 'done') {
    content = goalWaiting ? (
      <GoalTransition onDone={() => setGoalWaiting(false)} />
    ) : (
      <LongSessionResult
        project={project}
        sessionMs={elapsedMs}
        done={done}
        saveError={timeError}
        onClose={close}
      />
    );
  } else if (phase === 'break' || !round) {
    content = (
      <SessionBreak
        minutes={minutes}
        elapsedMs={elapsedMs}
        done={done}
        next={round && { kind: round.kind, title: round.kind === 'cards' ? null : round.title }}
        error={error}
        onStart={start}
        onRetry={() => {
          setError(null);
          setAttempt((n) => n + 1);
        }}
        onEnd={finish}
        onClose={close}
      />
    );
  } else if (round.kind === 'cards') {
    content = (
      <FlashcardSession
        // A new session for every flashcard round.
        key={done.length}
        deckId={round.deckId}
        limit={CARDS_PER_ROUND}
        onDone={cardsDone}
        label={t('long.round', { n: done.length + 1, title: t(ROUND_TITLES.cards) })}
      />
    );
  } else {
    const { kind, part } = round;
    content = (
      <PracticeSession
        key={done.length}
        pages={part.pages}
        lessonOf={part.lessonOf}
        lang={part.lang}
        targetLang={part.targetLang}
        calm={part.calm}
        courseId={part.courseId}
        teachFor={part.teachFor}
        goalReachedBefore={goalWaiting}
        resultTitle={t('long.roundDone', { n: done.length + 1 })}
        resultText={t('long.roundText')}
        onFinished={() => {
          part
            .finish()
            .then((moved) => moved && setStep(moved))
            .catch((reason: unknown) =>
              setSaveError(reason instanceof Error ? reason.message : String(reason)),
            );
        }}
        resultFooter={
          <>
            {step && <CourseStepBar step={step} />}
            {saveError && <ThemedText style={{ color: theme.danger }}>{saveError}</ThemedText>}
            <Button
              title={t('common.continue')}
              tone="success"
              enterKey
              onPress={() => {
                // A waiting goal was celebrated at the end of this round.
                setGoalWaiting(false);
                roundDone(kind);
              }}
            />
          </>
        }
        onClose={close}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Only the flashcards use the header; the other pages are full screen with their own ✕. */}
      <Stack.Screen options={{ headerShown: phase === 'round' && round?.kind === 'cards' }} />
      {clockView}
      {content}
    </View>
  );
}

/**
 * The session's clock, without anything to see: a component of its own, so
 * its tick every second does not draw the whole session again.
 */
function SessionClock({
  courseId,
  running,
  onTick,
  onError,
}: {
  courseId: string;
  running: boolean;
  onTick: (ms: number) => void;
  onError: (message: string | null) => void;
}) {
  const timer = useFocusTimer(courseId, running, null, null, 'drop');
  useEffect(() => onTick(timer.sessionMs), [onTick, timer.sessionMs]);
  useEffect(() => onError(timer.saveError), [onError, timer.saveError]);
  return null;
}
