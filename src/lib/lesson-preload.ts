import { prepareConversation, prepareLesson, writeLessonAhead } from '@/lib/ai';
import { supabase } from '@/lib/supabase';

/** Lessons being written in advance right now. */
const ahead = new Map<string, Promise<void>>();
/** Lessons asked for in advance in this app session: not asked again. */
const asked = new Set<string>();

/**
 * Writes a lesson in advance (kept as a draft on the server until the
 * learner starts it; its words do not enter the reviews before that), so
 * starting it later is quick. Once per lesson and app session; errors are
 * ignored, since starting the lesson simply writes it then.
 */
export function preloadLesson(lessonId: string): void {
  if (asked.has(lessonId)) return;
  asked.add(lessonId);
  const call = writeLessonAhead(lessonId)
    .catch(() => {})
    .finally(() => ahead.delete(lessonId));
  ahead.set(lessonId, call);
}

/**
 * Starts a lesson: saves its content (from the draft written in advance,
 * or written by AI now). If it is still being written in advance, that is
 * waited for first instead of writing it twice. A conversation that is still
 * missing is written afterwards, without waiting: it comes at the end of the
 * lesson, and the lesson works without it.
 */
export async function ensureLessonPrepared(lessonId: string): Promise<void> {
  await ahead.get(lessonId);
  if (await prepareLesson(lessonId)) prepareConversation(lessonId).catch(() => {});
}

/** Writes the course's lesson after `position` in advance, if it is not started or written yet. */
export function preloadLessonAfter(courseId: string, position: number): void {
  Promise.resolve(
    supabase
      .from('lessons')
      .select('id, prepared_at, draft_at')
      .eq('course_id', courseId)
      .gt('position', position)
      .order('position')
      .limit(1)
      .maybeSingle(),
  ).then(
    ({ data }) => {
      if (data && !data.prepared_at && !data.draft_at) preloadLesson(data.id);
    },
    () => {},
  );
}
