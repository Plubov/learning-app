/**
 * The app's side of the internal AI interface (CLAUDE.md rules 3 and 4).
 * Each function asks the Edge Function "ai" to do one task; the function
 * calls the model on the server, validates the answer and stores it. Nothing
 * here knows which provider or model is used, and no key is in the app.
 * After a call succeeds, the screens read the result from the database.
 */
import { FunctionsHttpError } from '@supabase/supabase-js';

import { getLanguage } from '@/lib/i18n';
import { translate } from '@/lib/i18n/translate';
import { supabase } from '@/lib/supabase';

async function callAi(body: Record<string, unknown>): Promise<void> {
  // The app's language goes along, so everything the AI writes is in it.
  const { error } = await supabase.functions.invoke('ai', { body: { ...body, lang: getLanguage() } });
  if (!error) return;
  const t = (key: Parameters<typeof translate>[1], values?: Record<string, string | number>) =>
    translate(getLanguage(), key, values);
  let message = t('ai.unreachable');
  if (error instanceof FunctionsHttpError) {
    // The function answers errors as {"error": "sentence for the learner"}.
    const response = error.context as Response;
    const answer: unknown = await response.json().catch(() => null);
    if (typeof answer === 'object' && answer !== null && 'error' in answer) {
      message = String(answer.error);
    } else if (response.status === 504 || response.status === 546) {
      // The platform stopped the function: it ran too long or used too much memory.
      message = t('ai.tooLong');
    } else {
      message = t('ai.serverError', { status: response.status });
    }
  }
  throw new Error(message);
}

/**
 * Writes the course plan (roadmap, timeline, lessons). Called once after a
 * course is created, and again only when the learner changes the goal or
 * asks the tutor for a different plan (`instructions`). Lessons already
 * started are kept. Can take a minute or two.
 */
export function planCourse(courseId: string, instructions?: string): Promise<void> {
  return callAi({ task: 'plan_course', courseId, instructions });
}

/** Writes a lesson's explanation and items. Once per lesson. */
export function prepareLesson(lessonId: string): Promise<void> {
  return callAi({ task: 'prepare_lesson', lessonId });
}

/**
 * Writes a fresh quiz for a lesson.
 * @param proficiency 0..1 per item id (see proficiency.ts); decides what is
 *   practised and how hard.
 */
export function generatePractice(lessonId: string, proficiency: Record<string, number>): Promise<void> {
  return callAi({ task: 'generate_practice', lessonId, proficiency });
}

/**
 * Writes a new conversation for a lesson of a language course (stored in
 * lessons.conversation): a situation and a few turns to answer by speaking.
 */
export function prepareConversation(lessonId: string): Promise<void> {
  return callAi({ task: 'prepare_conversation', lessonId });
}

/** Sends one message to the course's tutor; the reply is stored in course_messages. */
export function askTutor(courseId: string, message: string): Promise<void> {
  return callAi({ task: 'chat', courseId, message });
}

/**
 * Reads the next unread part of an uploaded file (a photo, or a few pages of
 * a PDF) into text and appends it to the source. Call it until the source is
 * read; see readAllParts in study.ts. One call takes up to about a minute.
 */
export function readMaterial(sourceId: string): Promise<void> {
  return callAi({ task: 'read_material', sourceId });
}

/**
 * Reads the photos of a handwritten solution and checks it, or gives a hint
 * for the next step, depending on the homework's mode. The result is stored
 * on the homework row.
 */
export function gradeAnswer(homeworkId: string): Promise<void> {
  return callAi({ task: 'check_homework', homeworkId });
}

/**
 * Translates the words of Korean sentences of a session, for tapping a
 * word (stored in sentence_glosses; sentences done before are skipped).
 * One call for many sentences, so tapping does not cost a call per word.
 */
export function glossSentences(courseId: string, sentences: string[]): Promise<void> {
  return callAi({ task: 'gloss_sentences', courseId, sentences });
}
