/**
 * Word translations: in a lesson, the learner taps a Korean word and sees
 * what it means in its sentence. The AI translates all words of a sentence
 * at once (Edge Function task gloss_sentences, see ai.ts), the translations
 * are kept in sentence_glosses, and this file finds the sentences of a
 * session and reads the stored translations.
 */
import { glossSentences, type SentenceGloss } from '@/lib/course-content';
import { supabase } from '@/lib/supabase';

export { GLOSS_LIMITS, glossWords, tapPieces, type SentenceGloss } from '@/lib/course-content';

/** Answers and options are not shown before answering, so they are not asked about. */
const HIDDEN_KEYS = new Set(['options', 'tiles', 'answer', 'answers', 'alternatives', 'itemId', 'id']);

/**
 * The Korean sentences on the pages of a session, in order, each once: the
 * ones the learner might tap, so the first tap can translate them together.
 */
export function sessionSentences(pages: unknown): string[] {
  const found: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === 'string') found.push(...glossSentences(value));
    else if (Array.isArray(value)) value.forEach(walk);
    else if (typeof value === 'object' && value !== null) {
      for (const [key, entry] of Object.entries(value)) if (!HIDDEN_KEYS.has(key)) walk(entry);
    }
  };
  walk(pages);
  return [...new Set(found)];
}

/**
 * The sentences to ask about when `sentence` is tapped: it first, then the
 * others of the session not translated yet, at most `max`.
 */
export function batchFor(sentence: string, all: readonly string[], known: ReadonlySet<string>, max: number) {
  return [sentence, ...all.filter((s) => s !== sentence && !known.has(s))].slice(0, max);
}

/** The words of a sentence as stored: [{word, gloss}]; [] for anything else. */
function wordsOf(value: unknown): SentenceGloss['words'] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (w): w is { word: string; gloss: string } =>
      typeof w === 'object' && w !== null && typeof w.word === 'string' && typeof w.gloss === 'string',
  );
}

/** Sentences per database request (they go into the address). */
const CHUNK = 15;

/** The stored translations of these sentences in the course's language. */
export async function loadGlosses(
  courseId: string,
  sentences: readonly string[],
): Promise<Map<string, SentenceGloss['words']>> {
  const result = new Map<string, SentenceGloss['words']>();
  if (sentences.length === 0) return result;
  const course = await supabase.from('courses').select('content_lang').eq('id', courseId).maybeSingle();
  if (course.error) throw new Error(course.error.message);
  const lang = course.data?.content_lang;
  // Without a course language nothing was translated for this course yet.
  if (!lang) return result;
  for (let i = 0; i < sentences.length; i += CHUNK) {
    const { data, error } = await supabase
      .from('sentence_glosses')
      .select('sentence, words')
      .eq('lang', lang)
      .in('sentence', sentences.slice(i, i + CHUNK));
    if (error) throw new Error(error.message);
    for (const row of data) result.set(row.sentence, wordsOf(row.words));
  }
  return result;
}
