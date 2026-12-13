/**
 * How much typing a session asks for. Typing a whole sentence takes the
 * longest, so a session keeps at most one sentence translation to type;
 * the others become sentence building with word tiles (same prompt, same
 * answer). Gaps (one word or ending) stay typed. Works on lessons already
 * stored as well, without asking the AI again. Pure (randomness is a
 * parameter), so it can be tested.
 */
import { wordKey } from '@/lib/course-content';
import { tilesFor, type Exercise } from '@/lib/exercises';
import type { FlowPage } from '@/lib/lesson-flow';
import { subjectVariants } from '@/lib/text';

/** Sentence translations typed per session; the rest are built from tiles. */
export const TYPED_SENTENCES = 1;
/** Wrong tiles added to a sentence that was a translation. */
const EXTRA_TILES = 2;

type Translate = Extract<Exercise, { kind: 'translate' }>;

const words = (sentence: string) =>
  sentence
    .split(/\s+/)
    .map((word) => word.replace(/[.,!?。！？]+$/, ''))
    .filter((word) => word !== '');

/**
 * Wrong tiles for `exercise`: words of the session's other answers that are
 * in none of its right sentences, including the forms with "I" (저는, …)
 * added or left out, so a wrong tile can never make a right sentence.
 */
function extraTiles(exercise: Translate, pool: readonly string[], random: () => number): string[] {
  const right = new Set(
    [exercise.answer, ...exercise.alternatives]
      .flatMap((sentence) => [...subjectVariants(sentence), `저는 ${sentence}`, `제가 ${sentence}`])
      .flatMap(words)
      .map(wordKey),
  );
  const candidates = [...new Set(pool)].filter((word) => !right.has(wordKey(word)));
  const picked: string[] = [];
  while (picked.length < EXTRA_TILES && candidates.length > 0) {
    picked.push(candidates.splice(Math.floor(random() * candidates.length), 1)[0]);
  }
  return picked;
}

/**
 * The session's pages with at most TYPED_SENTENCES sentence translations
 * left to type: the one kept is in the final test if there is one there,
 * otherwise the last one; every other becomes sentence building.
 */
export function fewerTyped(pages: readonly FlowPage[], random: () => number = Math.random): FlowPage[] {
  const translations = pages.flatMap((page, index) =>
    page.kind === 'exercise' && page.exercise.kind === 'translate'
      ? [{ index, test: page.test === true }]
      : [],
  );
  if (translations.length <= TYPED_SENTENCES) return [...pages];
  const inTest = translations.filter((t) => t.test);
  const kept = new Set(
    (inTest.length > 0 ? inTest : translations).slice(-TYPED_SENTENCES).map((t) => t.index),
  );
  // Words of all sentence answers in the session, for wrong tiles.
  const pool = pages.flatMap((page) =>
    page.kind === 'exercise' && (page.exercise.kind === 'translate' || page.exercise.kind === 'build')
      ? words(page.exercise.answer)
      : [],
  );
  return pages.map((page, index) => {
    if (page.kind !== 'exercise' || page.exercise.kind !== 'translate' || kept.has(index)) return page;
    const exercise = page.exercise;
    return {
      ...page,
      exercise: {
        kind: 'build',
        itemId: exercise.itemId,
        prompt: exercise.prompt,
        answer: exercise.answer,
        alternatives: exercise.alternatives,
        tiles: tilesFor(exercise.answer, extraTiles(exercise, pool, random), random),
        explanation: exercise.explanation,
      },
    };
  });
}

/**
 * The session's pages with one conversation turn answered freely: the last
 * turn (where a conversation opens up most) is marked `free`, so the
 * learner may say anything grammatical that fits instead of what the hint
 * asks. Used for the daily session and extra practice, not for a lesson's
 * own run, which practises exactly its content. Pages without a
 * conversation stay as they are.
 */
export function withFreeTalk(pages: readonly FlowPage[]): FlowPage[] {
  let last = -1;
  pages.forEach((page, index) => {
    if (page.kind === 'exercise' && page.exercise.kind === 'talk') last = index;
  });
  return pages.map((page, index) =>
    index === last && page.kind === 'exercise' && page.exercise.kind === 'talk'
      ? { ...page, exercise: { ...page.exercise, free: true } }
      : page,
  );
}
