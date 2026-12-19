/**
 * A lesson as one session. Pure functions (randomness is a parameter), so
 * they can be tested; the screen is src/app/(app)/courses/[courseId]/lessons/[lessonId].tsx
 * and the session src/components/session/practice-session.tsx.
 *
 * The first time ('full'):
 *   1. Introduction: every new item on its own page (a word like a
 *      flashcard, an idea with a headline), with an example sentence, and
 *      right after it 1 or 2 exercises in which the learner uses it
 *      (building a sentence, typing a gap, translating).
 *   2. Repetition: exercises across the whole lesson, with the turns of a
 *      conversation in the middle (language courses). A wrong answer comes
 *      back at the end of this part.
 *   3. A short final test.
 * Later ('practice'): the repetition and the test again, newly mixed.
 * 'teach' (Teach me again): only the introduction with its exercises.
 *
 * Lessons prepared before 2026-12-11 have no units; they run their old
 * guided steps (lesson-flow.ts) followed by their practice, so they also
 * work with the one button.
 */
import {
  isLessonRun,
  type LessonDrill,
  type LessonExplanation,
  type LessonRun,
  type StoredConversation,
  type StoredPractice,
} from '@/lib/course-content';
import {
  buildExercises,
  buildReviewExercises,
  exerciseFor,
  REVIEW_ITEMS,
  type Exercise,
  type PracticeItem,
} from '@/lib/exercises';
import { withFreeTalk } from '@/lib/exercise-mix';
import { buildFlow, explanationSteps, type FlowItem, type FlowPage, type TeachUnit } from '@/lib/lesson-flow';
import type { ReviewData } from '@/lib/courses';

export type RunMode = 'full' | 'practice' | 'teach';

/** What a lesson run is made from (see LessonDetail in courses.ts). */
export type RunSource = {
  explanation: LessonExplanation;
  items: readonly (FlowItem & { proficiency: number })[];
  practice: StoredPractice | null;
  conversation: StoredConversation | null;
  /** The language being learned; null for other subjects. */
  targetLang: string | null;
};

/**
 * Exercises of the repetition and of the test in one run; the rest waits for
 * the next time. Lowered on 2026-12-19 (from 10 and all) so a daily lesson
 * takes about 30% less time, older lessons included.
 */
export const PRACTICE_EXERCISES = 7;
export const TEST_EXERCISES = 3;

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const page = (exercise: Exercise, test = false): FlowPage => ({
  kind: 'exercise',
  exercise,
  retry: false,
  test,
});

/** The turns of a conversation as exercises (only those whose item is in the lesson). */
export function talkExercises(
  conversation: StoredConversation | null,
  itemIds: ReadonlySet<string>,
): Exercise[] {
  if (!conversation) return [];
  return conversation.turns
    .filter((turn) => itemIds.has(turn.item_id))
    .map((turn) => ({
      kind: 'talk',
      itemId: turn.item_id,
      scenario: conversation.scenario,
      partner: conversation.partner,
      line: turn.partner,
      lineTranslation: turn.partner_translation,
      answers: turn.answers,
      hint: turn.hint,
    }));
}

/**
 * How each item is taught: the unit written for it, or (older lessons) a
 * word card made from the item itself. Used for the introduction and for
 * "Teach me again" on an exercise.
 */
export function teachUnits(source: Pick<RunSource, 'explanation' | 'items'>): Map<string, TeachUnit> {
  const byTerm = new Map(source.items.map((item) => [item.term, item]));
  const units = new Map<string, TeachUnit>();
  if (isLessonRun(source.explanation)) {
    for (const unit of source.explanation.units) {
      const item = byTerm.get(unit.term);
      if (!item) continue;
      units.set(item.id, {
        itemId: item.id,
        term: item.term,
        meaning: item.meaning,
        style: unit.style,
        title: unit.title,
        parts: unit.parts,
        example: unit.example && unit.example.text !== '' ? unit.example : null,
      });
    }
  }
  for (const item of source.items) {
    if (units.has(item.id)) continue;
    units.set(item.id, {
      itemId: item.id,
      term: item.term,
      meaning: item.meaning,
      style: 'word',
      title: '',
      parts: item.notes ? [{ text: item.notes, target: false }] : [],
      example: null,
    });
  }
  return units;
}

/**
 * The repetition: `exercises` mixed, at most PRACTICE_EXERCISES, with the
 * conversation's turns together (they follow each other) after the first
 * half. Starts with its own page.
 */
function repetition(
  exercises: readonly Exercise[],
  talk: readonly Exercise[],
  random: () => number,
): FlowPage[] {
  if (exercises.length === 0 && talk.length === 0) return [];
  const mixed = shuffled(exercises, random).slice(0, PRACTICE_EXERCISES);
  const middle = Math.ceil(mixed.length / 2);
  return [
    { kind: 'phase', phase: 'practice' },
    ...[...mixed.slice(0, middle), ...talk, ...mixed.slice(middle)].map((exercise) => page(exercise)),
  ];
}

function finalTest(exercises: readonly Exercise[], random: () => number): FlowPage[] {
  if (exercises.length === 0) return [];
  return [
    { kind: 'phase', phase: 'test' },
    ...shuffled(exercises, random)
      .slice(0, TEST_EXERCISES)
      .map((exercise) => page(exercise, true)),
  ];
}

function newRun(run: LessonRun, source: RunSource, mode: RunMode, random: () => number): FlowPage[] {
  const idOf = new Map(source.items.map((item) => [item.term, item.id]));
  const exercisesOf = (drills: readonly LessonDrill[]) =>
    drills.flatMap((drill) => {
      const id = idOf.get(drill.term);
      return id ? exerciseFor(drill, id, source.targetLang, random) : [];
    });
  const taught = teachUnits(source);

  const introduction: FlowPage[] = run.units.flatMap((unit) => {
    const id = idOf.get(unit.term);
    const teach = id ? taught.get(id) : undefined;
    if (!teach) return [];
    return [
      { kind: 'teach' as const, unit: teach },
      ...exercisesOf(unit.exercises).map((exercise) => page(exercise)),
    ];
  });
  if (mode === 'teach') return introduction;

  const talk = talkExercises(source.conversation, new Set(source.items.map((item) => item.id)));
  const review = exercisesOf(run.review);
  const test = exercisesOf(run.test);
  if (mode === 'full') {
    return [...introduction, ...repetition(review, talk, random), ...finalTest(test, random)];
  }
  // Practising again: the introduction's exercises join the repetition, so it varies.
  const fromUnits = run.units.flatMap((unit) => exercisesOf(unit.exercises));
  return [...repetition([...review, ...fromUnits], talk, random), ...finalTest(test, random)];
}

function oldRun(source: RunSource, mode: RunMode, random: () => number): FlowPage[] {
  if (isLessonRun(source.explanation)) return [];
  const guided = buildFlow(source.explanation, source.items, source.targetLang, random);
  if (mode === 'teach') return guided;
  const items: PracticeItem[] = source.items.map(({ id, term, meaning, proficiency }) => ({
    id,
    term,
    meaning,
    proficiency,
  }));
  const practice = source.practice
    ? buildExercises(source.practice.questions, items, source.targetLang, random)
    : [];
  const talk = talkExercises(source.conversation, new Set(items.map((item) => item.id)));
  const rest = repetition(practice, talk, random);
  return mode === 'full' ? [...guided, ...rest] : rest;
}

/**
 * The pages of a lesson run. Empty when there is nothing to do in that mode
 * (an older lesson with no practice written yet, when practising again):
 * the screen then asks AI for new exercises.
 */
export function buildLessonRun(
  source: RunSource,
  mode: RunMode,
  random: () => number = Math.random,
): FlowPage[] {
  return isLessonRun(source.explanation)
    ? newRun(source.explanation, source, mode, random)
    : oldRun(source, mode, random);
}

/**
 * Extra practice: the exercises AI just wrote for the learner's level, with
 * the new conversation's turns, the last of them answered freely. No test: it is extra.
 */
export function extraPracticeRun(source: RunSource, random: () => number = Math.random): FlowPage[] {
  // Only the written questions: no matching pairs or listening, which are passive.
  const exercises = (source.practice?.questions ?? []).flatMap((question) =>
    exerciseFor(question, question.item_id, source.targetLang, random),
  );
  const talk = talkExercises(source.conversation, new Set(source.items.map((item) => item.id)));
  const middle = Math.ceil(exercises.length / 2);
  return withFreeTalk(
    [...exercises.slice(0, middle), ...talk, ...exercises.slice(middle)].map((exercise) => page(exercise)),
  );
}

/**
 * How "Start lesson" runs a lesson: the whole lesson the first time (and
 * until its guided part was finished), afterwards practising it again.
 */
export function startMode(lesson: { started: boolean; learned: boolean; completed: boolean }): RunMode {
  return lesson.started && (lesson.completed || lesson.learned) ? 'practice' : 'full';
}

/** The language of a lesson's own text (the learner's), for reading it aloud; null when unknown. */
export function lessonLang(explanation: LessonExplanation | null): string | null {
  if (!explanation) return null;
  return isLessonRun(explanation) ? explanation.lang : explanationSteps(explanation).lang;
}

/**
 * A review stop as a session: the words being reviewed (weakest first) as
 * a look back, then the exercises. Empty when there is nothing to review.
 * `lessonOf` tells which lesson each item's answers count for.
 */
export function reviewStopRun(
  data: Pick<ReviewData, 'items' | 'questions' | 'targetLang'>,
  random: () => number = Math.random,
): { pages: FlowPage[]; lessonOf: Map<string, string> } {
  const exercises = buildReviewExercises(data.items, data.questions, data.targetLang, random);
  const words = [...data.items].sort((a, b) => a.proficiency - b.proficiency).slice(0, REVIEW_ITEMS);
  return {
    pages:
      exercises.length === 0
        ? []
        : [
            { kind: 'words', words: words.map(({ id, term, meaning }) => ({ id, term, meaning })) },
            ...exercises.map((exercise) => page(exercise)),
          ],
    // Items the learner added belong to no lesson: their answers are not recorded.
    lessonOf: new Map(data.items.flatMap((item) => (item.lessonId ? [[item.id, item.lessonId] as const] : []))),
  };
}
