/**
 * The daily session: one study block of about 10 to 15 minutes, started
 * with the big button on Home. First the due flashcards (at most
 * CARDS_WITH_LESSON when a lesson follows; the rest stay due), then the
 * next lesson of the course worked on last, or its review stop when one is
 * due. Pure functions, so they can be tested; the session is
 * src/app/(app)/daily.tsx.
 */
import type { LessonStepKind } from '@/lib/course-progress';

/** Flashcards in a daily session that also has a lesson. */
export const CARDS_WITH_LESSON = 15;
/** Rough time per flashcard, for the estimate on the button. */
const SECONDS_PER_CARD = 10;
/** Rough minutes of a lesson run: the whole lesson, practising it again, a review stop. */
const LESSON_MINUTES = { full: 10, practice: 6, stop: 5 } as const;

/** What the plan needs of a course (see HomeCourse in courses.ts). */
export type PlanCourse = {
  id: string;
  title: string;
  planned: boolean;
  next: { id: string; position: number; title: string; step: LessonStepKind } | null;
  review: { afterId: string; afterPosition: number } | null;
};

export type DailyPart =
  | { kind: 'lesson'; courseId: string; courseTitle: string; lessonId: string; position: number; title: string }
  | { kind: 'stop'; courseId: string; courseTitle: string; afterId: string; upTo: number };

export type DailyPlan = {
  /** Flashcards to do. */
  cards: number;
  /** The card limit for the flashcard part; undefined: all of today's cards. */
  limit: number | undefined;
  /** The lesson part; null when no course has a lesson open. */
  part: DailyPart | null;
  /** Estimated length in whole minutes (at least 1). */
  minutes: number;
};

/**
 * The course to continue: the first (courses come ordered by priority and
 * last activity) that has a plan and a lesson or review stop open. The same
 * rule as Home used for its lesson tile.
 */
export function currentCourse<T extends PlanCourse>(courses: readonly T[]): T | null {
  return courses.find((course) => course.planned && (course.next !== null || course.review !== null)) ?? null;
}

/**
 * Today's daily session from the courses and the number of flashcards in
 * today's review; null when there is nothing to do.
 */
export function dailyPlan(courses: readonly PlanCourse[], dueCards: number): DailyPlan | null {
  const course = currentCourse(courses);
  let part: DailyPart | null = null;
  let lessonMinutes = 0;
  if (course?.review) {
    part = {
      kind: 'stop',
      courseId: course.id,
      courseTitle: course.title,
      afterId: course.review.afterId,
      upTo: course.review.afterPosition,
    };
    lessonMinutes = LESSON_MINUTES.stop;
  } else if (course?.next) {
    part = {
      kind: 'lesson',
      courseId: course.id,
      courseTitle: course.title,
      lessonId: course.next.id,
      position: course.next.position,
      title: course.next.title,
    };
    lessonMinutes = course.next.step === 'practise' ? LESSON_MINUTES.practice : LESSON_MINUTES.full;
  }
  const limit = part ? CARDS_WITH_LESSON : undefined;
  const cards = Math.max(0, limit === undefined ? dueCards : Math.min(dueCards, limit));
  if (cards === 0 && !part) return null;
  return {
    cards,
    limit,
    part,
    minutes: Math.max(1, Math.round(lessonMinutes + (cards * SECONDS_PER_CARD) / 60)),
  };
}
