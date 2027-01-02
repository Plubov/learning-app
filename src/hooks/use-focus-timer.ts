import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useAppActive } from '@/hooks/use-app-active';
import { awayNeedsQuestion, splitStretch } from '@/lib/focus';
import { saveFocusTime } from '@/lib/focus-data';

/** A running stretch is saved at least this often, so closing the app loses little. */
const SAVE_EVERY_MS = 60_000;
/**
 * Ticks come every second while the app runs. A longer gap means the app
 * was frozen in the background (a phone may freeze it before it can notice
 * leaving): the gap is time away.
 */
const GAP_MS = 10_000;
/** Failed saves in a row before the error is shown. */
const SAVE_TRIES = 3;
/** Failed saves in a row after which retrying stops (about 5 minutes). */
const MAX_RETRIES = 12;

type Stretch = { start: number; end: number };

/**
 * The focus timer. It runs from the start until the learner pauses or
 * finishes, also while they are away: another tab or app in front, or the
 * phone on standby (neither the browser nor the phone tells these apart,
 * nor which site or app was opened). Back after more than two minutes, the
 * time away is held as a question ("Were you working?"): yes or no answer
 * decides; left unanswered it counts. "Don't ask again" makes every later
 * absence of this session count without asking. Closing the app ends the
 * timer; time since the last save (at most a minute) is then lost.
 *
 * Time is saved as stretches of work (focus_time): every minute while the
 * learner is here, when they leave, and the time away once it counts. A
 * stretch that could not be saved is kept and retried with the next one.
 *
 * @param ready false until the project has loaded; the timer waits for it.
 * @param activityId the activity the time is booked on, or
 * @param milestoneId the milestone; both null = the project as a whole.
 * @param away what a long absence does: 'ask' (above), or 'drop' for sessions
 *   in the app, where nobody can work while they are away: it never counts.
 */
export function useFocusTimer(
  courseId: string,
  ready: boolean,
  activityId: string | null = null,
  milestoneId: string | null = null,
  away: 'ask' | 'drop' = 'ask',
) {
  const screenFocused = useIsFocused();
  const appActive = useAppActive();
  const [stopped, setStopped] = useState(false);
  const [paused, setPaused] = useState(false);
  /** Time saved (or waiting to be saved) in this session. */
  const [banked, setBanked] = useState(0);
  /** Start of the stretch that is counting now; null while not counting. */
  const [countingSince, setCountingSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [saveError, setSaveError] = useState<string | null>(null);
  /** Time away waiting for "Were you working?"; it is shown as counted. */
  const [question, setQuestion] = useState<Stretch | null>(null);

  const pending = useRef<Stretch[]>([]);
  const saving = useRef(false);
  /** Failed saves in a row; a retry follows each, the message only after several. */
  const failures = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** When the learner left while the timer ran; null while here. */
  const awaySince = useRef<number | null>(null);
  /** The same as `question`, for the effects and handlers (no double counting). */
  const openQuestion = useRef<Stretch | null>(null);
  /** "Don't ask again": every absence of this session counts. */
  const askingOffRef = useRef(false);

  const running = ready && !stopped && !paused;
  const here = screenFocused && appActive;
  /** Counting live, with the learner here; away time is added on return. */
  const counting = running && here;

  /**
   * Saves every waiting stretch in order; stops at the first failure and
   * keeps the rest. A failure is retried on its own: the save made when the
   * learner leaves often fails because the browser or phone cuts the
   * connection, and that is no reason for a message. Only when saving keeps
   * failing (SAVE_TRIES in a row) is the error shown.
   */
  const saveWaiting = useCallback(() => {
    const run = async (): Promise<void> => {
      if (saving.current) return;
      if (retryTimer.current) clearTimeout(retryTimer.current);
      retryTimer.current = null;
      saving.current = true;
      try {
        while (pending.current.length > 0) {
          const stretch = pending.current[0];
          await saveFocusTime(courseId, stretch.start, stretch.end, { activityId, milestoneId });
          pending.current.shift();
        }
        failures.current = 0;
        setSaveError(null);
      } catch (reason) {
        failures.current += 1;
        if (failures.current >= SAVE_TRIES)
          setSaveError(reason instanceof Error ? reason.message : String(reason));
        // 5 s, 10 s, 20 s, then every 30 s.
        const delay = Math.min(30_000, 5_000 * 2 ** (failures.current - 1));
        // Retries go on after the screen is closed, so time saved on leaving is
        // not lost; they stop after a while (the time stays unsaved then).
        if (failures.current < MAX_RETRIES) retryTimer.current = setTimeout(() => void run(), delay);
      } finally {
        saving.current = false;
      }
    };
    return run();
  }, [courseId, activityId, milestoneId]);

  // Coming back saves what is still waiting at once (the connection is back).
  useEffect(() => {
    if (here && pending.current.length > 0) void saveWaiting();
  }, [here, saveWaiting]);

  const bank = useCallback(
    (start: number, end: number) => {
      if (end <= start) return;
      setBanked((total) => total + (end - start));
      pending.current.push(...splitStretch(start, end));
      saveWaiting();
    },
    [saveWaiting],
  );

  /** Adds time away: at once when short, as a question when long. */
  const cameBack = useCallback(
    (since: number, back: number) => {
      if (!awayNeedsQuestion(back - since, askingOffRef.current)) {
        bank(since, back);
        return;
      }
      if (away === 'drop') return;
      // An earlier question still open counts, as unanswered ones do.
      const open = openQuestion.current;
      if (open) bank(open.start, open.end);
      openQuestion.current = { start: since, end: back };
      setQuestion(openQuestion.current);
    },
    [bank, away],
  );

  // Counting while here: a stretch begins now, is saved every minute, and
  // ends (and is saved) when the learner leaves, pauses or finishes.
  useEffect(() => {
    if (!counting) return;
    let start = Date.now();
    // Shown from the next moment on, like every later tick.
    const first = setTimeout(() => {
      setCountingSince(start);
      setNow(start);
    }, 0);
    let last = start;
    const tick = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time - last > GAP_MS) {
        // Frozen in the background without noticing: the gap is time away.
        bank(start, last);
        cameBack(last, time);
        start = time;
        setCountingSince(time);
      }
      last = time;
      if (time - start >= SAVE_EVERY_MS) {
        bank(start, time);
        start = time;
        setCountingSince(time);
      }
    }, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(tick);
      bank(start, Date.now());
      setCountingSince(null);
    };
  }, [counting, bank, cameBack]);

  // Leaving while the timer runs starts the time away; coming back adds it,
  // or holds it as a question when it was long.
  useEffect(() => {
    if (running && !here) {
      if (awaySince.current === null) awaySince.current = Date.now();
      return;
    }
    const since = awaySince.current;
    awaySince.current = null;
    if (since !== null && running) cameBack(since, Date.now());
  }, [running, here, cameBack]);

  /** Answers "Were you working?": yes counts the time away, no leaves it out. */
  function answer(working: boolean, dontAskAgain = false) {
    const open = openQuestion.current;
    if (open && working) bank(open.start, open.end);
    openQuestion.current = null;
    setQuestion(null);
    if (dontAskAgain) askingOffRef.current = true;
  }

  /** Ends the session; an unanswered question counts. */
  function stop() {
    const open = openQuestion.current;
    if (open) bank(open.start, open.end);
    openQuestion.current = null;
    setQuestion(null);
    setStopped(true);
  }

  const live = countingSince !== null ? Math.max(0, now - countingSince) : 0;
  return {
    /** Time counted in this session, live; time away waiting for an answer is included. */
    sessionMs: banked + live + (question ? question.end - question.start : 0),
    counting,
    paused,
    stopped,
    /** Time away waiting for "Were you working?"; null when there is no question. */
    awayMs: question ? question.end - question.start : null,
    saveError,
    togglePause: () => setPaused((p) => !p),
    stop,
    answer,
    retrySave: () => {
      failures.current = 0;
      void saveWaiting();
    },
  };
}
