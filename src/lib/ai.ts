/**
 * The app's side of the internal AI interface (CLAUDE.md rules 3 and 4).
 * Each function asks the Edge Function "ai" to do one task; the function
 * calls the model on the server, validates the answer and stores it. Nothing
 * here knows which provider or model is used, and no key is in the app.
 * After a call succeeds, the screens read the result from the database;
 * only checkAnswer gets its result back directly, because the session needs
 * the verdict at once and nothing is stored for it.
 */
import { FunctionsHttpError } from '@supabase/supabase-js';

import { getLanguage } from '@/lib/i18n';
import { toIsoDate } from '@/lib/streak';
import { translate } from '@/lib/i18n/translate';
import { supabase } from '@/lib/supabase';

/** Calls a task; returns the function's answer ({ok: true} or {ok: true, result}). */
async function callAi(body: Record<string, unknown>): Promise<unknown> {
  // The app's language goes along (a new course takes it as its language).
  const { data, error } = await supabase.functions.invoke('ai', { body: { ...body, lang: getLanguage() } });
  if (!error) return data;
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
export async function planCourse(courseId: string, instructions?: string): Promise<void> {
  await callAi({ task: 'plan_course', courseId, instructions });
}

/**
 * Whether a lesson still needs its conversation (prepareConversation). It is
 * asked for with a request of its own: lesson and conversation in one request
 * could pass the server's time limit with a slower AI model.
 */
function conversationNeeded(answer: unknown): boolean {
  if (typeof answer !== 'object' || answer === null || !('result' in answer)) return false;
  const result = answer.result;
  return typeof result === 'object' && result !== null && 'conversationNeeded' in result && result.conversationNeeded === true;
}

/**
 * Writes a lesson's explanation and items. Once per lesson. Returns whether
 * its conversation is still to be written (language courses).
 */
export async function prepareLesson(lessonId: string): Promise<boolean> {
  return conversationNeeded(await callAi({ task: 'prepare_lesson', lessonId, conversationLater: true }));
}

/**
 * Writes a lesson in advance, before the learner gets there; kept as a
 * draft that prepareLesson then uses, so starting it is quick. Its items
 * become flashcards only when the lesson starts.
 */
export async function writeLessonAhead(lessonId: string): Promise<void> {
  await callAi({ task: 'preload_lesson', lessonId });
}

/**
 * Writes a started lesson anew with the current AI model (units, examples,
 * exercises). Its items, the learner's flashcards, stay. Returns whether a
 * new conversation is to be written (language courses).
 */
export async function regenerateLesson(lessonId: string): Promise<boolean> {
  return conversationNeeded(await callAi({ task: 'regenerate_lesson', lessonId, conversationLater: true }));
}

/**
 * Writes a fresh quiz for a lesson.
 * @param proficiency 0..1 per item id (see proficiency.ts); decides what is
 *   practised and how hard.
 */
export async function generatePractice(lessonId: string, proficiency: Record<string, number>): Promise<void> {
  await callAi({ task: 'generate_practice', lessonId, proficiency });
}

/**
 * Writes a new conversation for a lesson of a language course (stored in
 * lessons.conversation): a situation and a few turns to answer by speaking.
 */
export async function prepareConversation(lessonId: string): Promise<void> {
  await callAi({ task: 'prepare_conversation', lessonId });
}

/** Sends one message to the course's tutor; the reply is stored in course_messages. */
export async function askTutor(courseId: string, message: string): Promise<void> {
  await callAi({ task: 'chat', courseId, message });
}

/**
 * Reads the next unread part of an uploaded file (a photo, or a few pages of
 * a PDF) into text and appends it to the source. Call it until the source is
 * read; see readAllParts in study.ts. One call takes up to about a minute.
 */
export async function readMaterial(sourceId: string): Promise<void> {
  await callAi({ task: 'read_material', sourceId });
}

/**
 * Reads the photos of a handwritten solution and checks it, or gives a hint
 * for the next step, depending on the homework's mode. The result is stored
 * on the homework row.
 */
export async function gradeAnswer(homeworkId: string): Promise<void> {
  await callAi({ task: 'check_homework', homeworkId });
}

/**
 * Translates the words of Korean sentences of a session, for tapping a
 * word (stored in sentence_glosses; sentences done before are skipped).
 * One call for many sentences, so tapping does not cost a call per word.
 */
export async function glossSentences(courseId: string, sentences: string[]): Promise<void> {
  await callAi({ task: 'gloss_sentences', courseId, sentences });
}

export type AnswerVerdict = { correct: boolean; feedback: string };

/**
 * Asks whether an answer the app could not match with its model answers is
 * right anyway (a conversation turn, a typed translation, or a flashcard): the AI judges
 * meaning and grammar. `feedback` is one sentence for the learner.
 */
export async function checkAnswer(
  /** Null for a flashcard of a deck without a course. */
  courseId: string | null,
  input: {
    /** 'flashcard': Korean typed for a meaning; another word that means the same counts. */
    kind: 'talk' | 'translate' | 'flashcard';
    prompt: string;
    scenario?: string;
    hint?: string;
    /** A conversation turn answered freely: anything grammatical that fits is right. */
    free?: boolean;
    answers: string[];
    given: string;
  },
): Promise<AnswerVerdict> {
  const data = await callAi({ task: 'check_answer', courseId, ...input });
  // The function's answer is JSON; its shape is checked here.
  const result = (data as { result?: unknown } | null)?.result as Partial<AnswerVerdict> | undefined;
  if (typeof result?.correct !== 'boolean') throw new Error('No verdict');
  return { correct: result.correct, feedback: typeof result.feedback === 'string' ? result.feedback : '' };
}

/**
 * Suggests the missing milestones of a project's roadmap, for its goal. The
 * answer is a draft: nothing is stored until the learner adds what they keep.
 */
export async function suggestRoadmap(courseId: string): Promise<string[]> {
  const data = await callAi({ task: 'suggest_roadmap', courseId, today: toIsoDate(new Date()) });
  const result = (data as { result?: { milestones?: unknown } } | null)?.result;
  if (!Array.isArray(result?.milestones)) throw new Error('No suggestions');
  return result.milestones.filter((m): m is string => typeof m === 'string');
}

export type SuggestedActivity = { title: string; estimateMinutes: number | null };

/**
 * Suggests 2 to 4 activities outside the app: for a stage of a course, or a
 * milestone of a project. A draft, like suggestRoadmap.
 */
export async function suggestActivities(
  courseId: string,
  where: { stage: number } | { milestoneId: string },
): Promise<SuggestedActivity[]> {
  const data = await callAi({ task: 'suggest_activities', courseId, ...where });
  const result = (data as { result?: { activities?: unknown } } | null)?.result;
  if (!Array.isArray(result?.activities)) throw new Error('No suggestions');
  return result.activities.flatMap((entry: unknown) => {
    const a = entry as { title?: unknown; estimate_minutes?: unknown };
    if (typeof a.title !== 'string') return [];
    return [
      { title: a.title, estimateMinutes: typeof a.estimate_minutes === 'number' ? a.estimate_minutes : null },
    ];
  });
}

/**
 * Suggests areas for a course's spider chart (Vocabulary, Past tense, ...),
 * besides the ones in the editor already. A draft, like suggestRoadmap.
 */
export async function suggestSkills(courseId: string, existing: string[]): Promise<string[]> {
  const data = await callAi({ task: 'suggest_skills', courseId, existing });
  const result = (data as { result?: { skills?: unknown } } | null)?.result;
  if (!Array.isArray(result?.skills)) throw new Error('No suggestions');
  return result.skills.filter((s): s is string => typeof s === 'string');
}

/** Sorts some of the course's unsorted items into its areas (stored by the server); returns how many are left. */
export async function sortSkills(courseId: string): Promise<number> {
  const data = await callAi({ task: 'sort_skills', courseId });
  const left = (data as { result?: { left?: unknown } } | null)?.result?.left;
  return typeof left === 'number' ? left : 0;
}

/** A model on offer for one tier, with prices and the learner's own use of it. */
export type ModelOption = {
  id: string;
  name: string;
  /** US dollars per million tokens; null when unknown. */
  inputPerM: number | null;
  outputPerM: number | null;
  /** The learner's calls with it in the last 30 days, and how many failed. */
  calls: number;
  failed: number;
  /** Average US dollars per call over those calls; null when unknown. */
  avgCost: number | null;
};

export type ModelTier = 'light' | 'plan';

export type TierModels = { standard: ModelOption; models: ModelOption[]; chosen: string | null };

/**
 * The models the learner may choose for the light and plan tasks (the list
 * is kept on the server), with prices and their own usage. Makes no AI call.
 */
export async function listModels(): Promise<Record<ModelTier, TierModels>> {
  const data = await callAi({ task: 'list_models' });
  const result = (data as { result?: Record<ModelTier, TierModels> } | null)?.result;
  if (!result?.light || !result?.plan) throw new Error('No model list');
  return result;
}

/** Saves the learner's model for a tier; null goes back to the standard. */
export async function chooseModel(tier: ModelTier, id: string | null): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Not logged in');
  const { error } = await supabase
    .from('profiles')
    .update(tier === 'light' ? { ai_light_model: id } : { ai_plan_model: id })
    .eq('user_id', auth.user.id);
  if (error) throw new Error(error.message);
}
