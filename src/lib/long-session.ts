/**
 * The long exercise session of the Focus area: 25 to 60 minutes on one
 * course, in rounds of a few minutes with a short break after each, until
 * the chosen time is used up, and a final test. This file decides what
 * comes next; long-session-data.ts loads the rounds and
 * src/app/(app)/long-session/[courseId].tsx runs them. Pure functions, so
 * they can be tested.
 */
import { buildReviewExercises, type Exercise } from '@/lib/exercises';
import type { CourseItems } from '@/lib/courses';
import type { FlowPage } from '@/lib/lesson-flow';

const MINUTE = 60_000;

/** The lengths to choose from, in minutes. */
export const SESSION_LENGTHS = [25, 45, 60] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];

/**
 * The kinds of rounds:
 *   cards   due flashcards
 *   lesson  the next lesson (or the review stop that is due)
 *   weak    the weakest words, like the Gym
 *   talk    conversations from finished lessons
 *   again   an earlier lesson practised again
 *   test    the final test, always last
 */
export type RoundKind = 'cards' | 'lesson' | 'weak' | 'talk' | 'again' | 'test';
type OpenKind = Exclude<RoundKind, 'test'>;

/** In this order when several have been done equally often. */
const ORDER: readonly OpenKind[] = ['cards', 'lesson', 'weak', 'talk', 'again'];

/** With less time left than this, the final test comes. */
const TEST_MS = 5 * MINUTE;

/** New lessons in one session: more new words at once do not stick. */
function lessonLimit(minutes: number): number {
  return minutes >= 45 ? 2 : 1;
}

/**
 * The next round, or null when the session is over. Rounds alternate: the
 * kind done least often so far comes next, never the same twice in a row
 * while there is another one. When the time is nearly used up, or nothing
 * else is left, the final test ends the session.
 */
export function nextRound(state: {
  minutes: number;
  elapsedMs: number;
  /** The rounds done so far, in order. */
  done: readonly RoundKind[];
  /** Which kinds have something to do right now. */
  available: Readonly<Record<OpenKind, boolean>>;
}): RoundKind | null {
  const { minutes, elapsedMs, done, available } = state;
  if (done.includes('test')) return null;
  const count = (kind: RoundKind) => done.filter((k) => k === kind).length;
  const last = done[done.length - 1];
  const open = ORDER.filter(
    (kind) => available[kind] && (kind !== 'lesson' || count('lesson') < lessonLimit(minutes)),
  );
  const timeIsUp = minutes * MINUTE - elapsedMs < TEST_MS;
  if (open.length === 0 || (timeIsUp && done.length > 0)) return done.length > 0 ? 'test' : null;
  const others = open.filter((kind) => kind !== last);
  const choices = others.length > 0 ? others : open;
  // sort() keeps the order of equals, so ORDER decides between them.
  return [...choices].sort((a, b) => count(a) - count(b))[0];
}

/** The items a round asked about (for the final test and to vary later rounds). */
export function itemsIn(pages: readonly FlowPage[]): string[] {
  const ids = pages.flatMap((page) => {
    if (page.kind !== 'exercise') return [];
    return page.exercise.kind === 'match'
      ? page.exercise.pairs.map((pair) => pair.itemId)
      : [page.exercise.itemId];
  });
  return [...new Set(ids)];
}

/** Questions in the final test. */
export const FINAL_QUESTIONS = 10;

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * The final test: one question per item, first about what this session
 * practised, then about other items practised before. No AI: the questions
 * were written for the lessons. Empty when there is too little to ask.
 */
export function finalTest(
  course: Pick<CourseItems, 'items' | 'questions' | 'targetLang'>,
  seen: ReadonlySet<string>,
  random: () => number = Math.random,
): FlowPage[] {
  const mixed = shuffled(course.items, random);
  const chosen = [
    ...mixed.filter((item) => seen.has(item.id)),
    ...mixed.filter((item) => !seen.has(item.id) && item.practised),
  ].slice(0, FINAL_QUESTIONS);
  // buildReviewExercises takes at most 8 items: two halves give all of them
  // a question. Matching pairs are left out; they help too much for a test.
  const half = Math.ceil(chosen.length / 2);
  const groups = chosen.length > 8 ? [chosen.slice(0, half), chosen.slice(half)] : [chosen];
  const questions: Exercise[] = groups
    .flatMap((items) => buildReviewExercises(items, course.questions, course.targetLang, random))
    .filter((exercise) => exercise.kind !== 'match');
  if (questions.length === 0) return [];
  return [
    { kind: 'phase', phase: 'test' },
    ...shuffled(questions, random).map(
      (exercise): FlowPage => ({ kind: 'exercise', exercise, retry: false, test: true }),
    ),
  ];
}

/** An earlier lesson's practice without its own test: the session has one at the end. */
export function withoutTest(pages: readonly FlowPage[]): FlowPage[] {
  const test = pages.findIndex((page) => page.kind === 'phase' && page.phase === 'test');
  return test === -1 ? [...pages] : pages.slice(0, test);
}
