/**
 * The Gym of a course: a short training session on the learner's weakest
 * items, from the knowledge model (proficiency from flashcard reviews and
 * earlier answers). Made without AI, like a review stop: the session is
 * built by reviewStopRun (lesson-run.ts) from questions already written.
 * Pure, so it can be tested; the data comes from loadGymData (courses.ts).
 */
import { REVIEW_ITEMS } from '@/lib/exercises';

export type GymCandidate = {
  proficiency: number;
  /** Reviewed or answered at least once: only then is a low score a weakness. */
  practised: boolean;
};

/**
 * The items to train: practised ones weakest first, then ones not practised
 * yet (such as words the learner just added), in the order given.
 */
export function gymItems<T extends GymCandidate>(items: readonly T[], count = REVIEW_ITEMS): T[] {
  const practised = items.filter((item) => item.practised).sort((a, b) => a.proficiency - b.proficiency);
  const fresh = items.filter((item) => !item.practised);
  return [...practised, ...fresh].slice(0, count);
}
