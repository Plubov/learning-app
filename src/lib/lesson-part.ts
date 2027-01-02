/**
 * A lesson or review stop as one part of a bigger session: the daily
 * session (daily.tsx) and the long session of the Focus area.
 */
import {
  loadLessonDetail,
  loadReviewData,
  markLessonCompleted,
  markReviewDone,
  type CourseStep,
} from '@/lib/courses';
import type { DailyPart } from '@/lib/daily-session';
import type { FlowPage, TeachUnit } from '@/lib/lesson-flow';
import { ensureLessonPrepared, preloadLessonAfter } from '@/lib/lesson-preload';
import { buildLessonRun, lessonLang, reviewStopRun, startMode, teachUnits } from '@/lib/lesson-run';

/** What PracticeSession needs to run a part, and what to record at its end. */
export type LessonPart = {
  pages: FlowPage[];
  lessonOf: (itemId: string) => string | null | undefined;
  lang: string | null;
  targetLang: string | null;
  calm: boolean;
  /** For tapping a word for its translation. */
  courseId: string;
  teachFor?: (itemId: string) => TeachUnit | undefined;
  /** Records that the part was finished; a lesson gives the course's progress step. */
  finish: () => Promise<CourseStep | void>;
};

/** The error when a part has nothing to run (shown translated). */
export const NOTHING = 'nothing-to-run';

/**
 * Loads a lesson or review stop; the first time a lesson is opened its
 * content is written by AI first (prepareLesson), which takes a while.
 */
export async function loadLessonPart(part: DailyPart): Promise<LessonPart> {
  if (part.kind === 'stop') {
    const data = await loadReviewData(part.courseId, part.afterId);
    const run = reviewStopRun(data);
    if (run.pages.length === 0) throw new Error(NOTHING);
    return {
      pages: run.pages,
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
    pages,
    lessonOf: () => lessonId,
    lang: lessonLang(explanation),
    targetLang: lesson.targetLang,
    calm: lesson.study,
    courseId: part.courseId,
    teachFor: (itemId) => taught.get(itemId),
    finish: () => markLessonCompleted(lessonId),
  };
}
