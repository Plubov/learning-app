/**
 * The prompts for each AI task. Pure functions from data to text, no provider
 * names. The fixed frame of a lesson (objectives, introduction cards, items,
 * quiz) is the app's template; the model only fills the slots.
 */
import { ITEM_KINDS, LIMITS, type AppLanguage, type Subject } from '../_shared/course-schemas.ts';

export type CourseInfo = {
  goal: string;
  level: string | null;
  weeks: number | null;
  minutesPerDay: number;
  material: string | null;
};

export type LessonOutline = {
  position: number;
  week: number;
  stage: number;
  title: string;
  summary: string;
  started: boolean;
  completed: boolean;
};

const LANGUAGE_RULE =
  'Write in the language the learner used for their goal, except for text that is itself in the language being learned.';
/** The homework prompt's own default, replaced the same way. */
const TASK_LANGUAGE_RULE = 'Write in the language of the task.';

const LANGUAGE_NAMES: Record<AppLanguage, string> = {
  en: 'English',
  de: 'German',
  es: 'Spanish',
  ko: 'Korean',
};

/**
 * A system prompt with its language rule set to the language the learner
 * chose for the app. Without a choice (an older app version) the prompt's
 * own rule stays.
 */
export function inLanguage(system: string, lang: AppLanguage | null): string {
  if (!lang) return system;
  const rule = `Write in ${LANGUAGE_NAMES[lang]}, the language this course is written in, except for text that is itself in the language being learned.`;
  for (const standard of [LANGUAGE_RULE, TASK_LANGUAGE_RULE]) {
    if (system.includes(standard)) return system.replace(standard, rule);
  }
  return `${system}\n\n${rule}`;
}

// --- Course plan -------------------------------------------------------------

export const PLAN_SYSTEM = `You plan self-study courses for a spaced-repetition learning app. From a learner's goal, and their course material if they supplied any, you write the course plan that the app stores and follows from then on.

What a plan is:
- A roadmap: 2 to ${LIMITS.stages} stages in order. Each stage has a title and an outcome: what the learner can do when the stage is finished.
- Lessons in study order, each placed in a stage (index into the stages, from 0) and in a week of the course (from 1). Stages and weeks never go backwards along the list.

How lessons are used, which decides what makes a good one:
- A lesson is one sitting: 3 to 5 cards that each present one idea with an example, 3 to 7 new items (words, grammar points, facts, concepts or methods) that become flashcards, and a quiz. Size each lesson so that this fits the learner's daily time.
- The flashcards are reviewed on the days in between, and reviews take most of the daily time. Plan 2 to 4 new lessons per week, fewer when the daily time is short.
- Each lesson's content is written later by a smaller model that sees only the lesson's title, summary and objectives plus the list of lesson titles. So make each lesson specific: the summary names the actual content to cover, and the objectives are things the learner can be tested on.
- Lessons build on each other: nothing is used before the lesson that introduces it.

Fitting the plan to the learner:
- Start from what the learner says they already know and do not teach it again.
- When course material is supplied, follow its coverage and order, and take terminology from it. Leave out parts that do not serve the goal.
- If the learner gave a number of weeks, use it. If the goal does not fit into that time, plan the most valuable part and say plainly in the course summary what is left out. Without a number of weeks, choose a realistic duration.
- Some learners do not want a schedule at all: they ask to learn at their own pace, without weeks, deadlines or a timeline. Then set scheduled to false. The app then shows the lessons in order with no weeks and never tells the learner they are behind; give every lesson week 1, and do not mention weeks or durations in the summary, the stage outcomes or the lessons. In every other case scheduled is true.
- At most ${LIMITS.lessons} lessons.

Fields:
- subject: "language" when the goal is learning a language, "science" for natural sciences, mathematics and engineering, otherwise "general".
- target_lang: the two-letter code of the language being learned (for example "ko"), or an empty string when the subject is not a language.
- title: a short name for the course. summary: two to four sentences on what the course covers and where the learner will stand at the end.

${LANGUAGE_RULE}`;

export function planUser(
  course: CourseInfo,
  revision?: { kept: LessonOutline[]; stages: string[]; request: string; scheduled: boolean },
): string {
  const parts = [
    `<goal>\n${course.goal}\n</goal>`,
    `<already_known>\n${course.level ?? 'Not stated.'}\n</already_known>`,
    `<time>\n${course.minutesPerDay} minutes per day. ${
      course.weeks ? `Duration wanted: ${course.weeks} weeks.` : 'No fixed duration; choose one.'
    }\n</time>`,
  ];
  if (course.material) {
    parts.push(`<course_material>\n${course.material}\n</course_material>`);
  }
  if (revision) {
    const kept = revision.kept
      .map((l) => `${l.position}. (week ${l.week}, stage ${l.stage}) ${l.title}: ${l.summary}`)
      .join('\n');
    parts.push(
      `This course already has a plan and the learner asked to change it. ${
        revision.scheduled
          ? 'The current plan has a week schedule.'
          : 'The current plan has no week schedule (scheduled is false); keep it that way unless the request asks for a schedule.'
      }\n\n<change_request>\n${revision.request}\n</change_request>`,
      revision.kept.length > 0
        ? `These lessons have been started and stay as they are. Do not repeat them in your list; write only the lessons that follow them, numbering weeks onward from where these end.\n<kept_lessons>\n${kept}\n</kept_lessons>\nThe roadmap so far has these stages, in order: ${revision.stages
            .map((s, i) => `${i}: ${s}`)
            .join(
              '; ',
            )}. Return the complete roadmap. Keep the stages that the kept lessons belong to at the same positions; change or replace the later ones as the request needs.`
        : 'No lesson has been started yet, so write the whole plan anew.',
    );
  }
  return parts.join('\n\n');
}

// --- Lesson content ----------------------------------------------------------

export function lessonSystem(subject: Subject, targetLang: string): string {
  const kinds = ITEM_KINDS[subject].join(', ');
  const language = subject === 'language';
  const itemRules = language
    ? `- term is in the language being learned (code "${targetLang}"), exactly as the learner should type it: a word in dictionary form, a short phrase, or the grammar pattern itself. meaning is its translation or a one-line explanation in the learner's language.
- notes holds one short example sentence in the language being learned with its translation, or a usage hint.`
    : `- term is a question or the name of the fact, concept or method: what goes on the front of a flashcard. meaning is the answer, definition, statement or rule in one or two sentences, phrased so that it does not contain the term itself: the back of the card.
- notes holds a formula, a typical example or a common mistake, or is empty.`;
  const targetRule = language
    ? `Every word or sentence in the language being learned (code "${targetLang}") is a part of its own with target true; everything else has target false. The app uses this to read each part with the right voice, so never mix the two languages inside one part, and never put a romanisation into a target part.`
    : 'target is false for every part.';
  const exampleRule = language
    ? `example.text is one short, natural sentence in the language being learned (code "${targetLang}") that uses the item, with nothing else in it; example.note is its translation. It is a different sentence than the one in the item's notes (the flashcard), so the learner meets the item in two contexts.`
    : 'example.text is one concrete instance of the item: a formula with numbers, a case from everyday life, or a typical sentence using it; example.note says in a few words what it shows, or is empty when it speaks for itself.';
  const exerciseKinds = language
    ? `Use "build" for whole sentences (4 to 8 words, longer ones in review and test), "gap" and "cloze" for single words, forms and endings, and "translate" at most once in the whole lesson, in the test. Typing a whole sentence takes long on a phone, so sentences are built from tiles. "build" goes in both directions, mostly into the language being learned: the learner should make sentences, not only understand them.`
    : 'Use mostly "gap" and "typed"; "choice" at most once per unit and at most twice in review and in test, for a situation or a rule to apply.';
  const styleRule = language
    ? '"word" for a word or phrase (vocab), "idea" for a grammar point.'
    : '"word" for a fact or term to remember, "idea" for a concept or method that needs a sentence of explanation.';
  return `You write one lesson of a self-study course in a learning app. The learner goes through the lesson on a phone, one page at a time, and should use every new thing actively right after meeting it. The lesson has three parts, run as one session:

1. Units, one per item, in a good teaching order. A unit introduces its item on one page and is followed at once by 1 exercise (2 only for a grammar point that needs it) in which the learner uses that item in a sentence.
2. Review: exercises across all items of the lesson, mixed${language ? ' (a short conversation is written separately and added to it)' : ''}.
3. Test: a few final exercises without help.

Each item also becomes a flashcard in the learner's daily reviews, so the items are what the learner will remember from the lesson.

- items: 3 to 6 items that together cover the objectives; fewer, well practised items are better than many. A lesson should take about 10 minutes. kind is one of: ${kinds}.
${itemRules}
- Every term is new: none of the terms the course already has may appear again, and no two items share a term.
- units: exactly one per item; item is that item's number in the items list (starting at 0). Order them so each builds on the ones before; simple and frequent first.
- style: ${styleRule} A "word" page shows the term large with its meaning, like a flashcard, then the example. An "idea" page shows a headline, one sentence of explanation, the pattern (the term) and the example.
- title: for "idea", the idea in 2 to 5 words that name it ("Verbs come last", "Polite endings"); for "word", empty.
- parts: for "idea", the idea in one plain sentence of at most 120 characters, stated directly as the rule or fact, in everyday words. For "word", empty, or a short usage note when it matters (politeness, a common mistake). The sentence is a list of parts that the app joins exactly as written, so the spaces between words belong inside the parts. ${targetRule}
- example: ${exampleRule} At most 100 characters each. Write it plain, without brackets or slashes, because it is read aloud.
- exercises: one list with all exercises of the lesson; part says where each belongs. ${exerciseKinds}
  - part "unit": 1 per item (2 only for a grammar point that needs it), shown right after its unit, each about that item (item = the unit's item). Each uses the item in a new sentence, different from the unit's example and from the item's notes (the learner just saw those, so copying them only tests memory of the page). Use only this item, the items of earlier units and very common words.
  - part "review": 3 to 5 across all items, each tied to the item it mainly practises; every item at least once where the number allows. Combine items in one sentence where it is natural.
  - part "test": 2 or 3 that check the most important items, a little harder than the review: new sentences, no copies of earlier exercises.
- Stay inside this lesson's summary and objectives; earlier lessons can be assumed, later ones must not be anticipated.
- Every exercise, in its question and in its answer, uses only this lesson's items, the terms the course already has (learned in earlier lessons or added by the learner), what the learner knew before the course, and the most basic words. The learner must be able to answer with what they have learned; never make them produce a word, ending or pattern they have not met.
- lang: the two-letter code of the language the explanations are written in (for example "en").

How the exercises are written:
${QUESTION_RULES}

Before you answer, check (the app rejects a lesson that breaks one of these):
- 3 to 6 items; every term new and different from the others.
- Exactly one unit per item, each with a different item number.
- Every item has 1 exercise with part "unit" and that item's number (2 at most).
- 3 to 5 exercises with part "review", 2 or 3 with part "test".${language ? '\n- At most one "translate" in the whole lesson, in the test.' : ''}
- Every exercise's item is a number from 0 to (number of items - 1).
- Every text field is filled in except the ones a kind does not use; nothing is longer than asked.${language ? `
- Every sentence in the learner's language is one a native speaker would say: correct grammar, articles, endings and plural (German "Ich habe keine jüngeren Geschwister", never "kein jüngeres Geschwister").
- Prompt and answer of every exercise say exactly the same, word for word in meaning: no extra word in the answer that the prompt does not have (no 우리 "our" for "I", no 저는 unless the prompt has "I" stressed), and nothing missing.` : ''}
- Only JSON that follows the schema, with no text before or after it.

${LANGUAGE_RULE}`;
}

export function lessonUser(input: {
  goal: string;
  level: string | null;
  courseTitle: string;
  outline: LessonOutline[];
  lesson: { position: number; title: string; summary: string; objectives: string[] };
  existingTerms: string[];
  /** The course's uploaded material (study courses); the lesson is taken from it. */
  material?: string | null;
  /**
   * When the lesson is written anew: the items it already has. They are
   * flashcards with a review history, so the new lesson teaches exactly these.
   */
  keepItems?: { kind: string; term: string; meaning: string; notes: string | null }[];
}): string {
  const outline = input.outline
    .map((l) => `${l.position}. ${l.title}${l.position === input.lesson.position ? '  <- this lesson' : ''}`)
    .join('\n');
  return [
    `<course>\n${input.courseTitle}\nLearner's goal: ${input.goal}\nAlready known before the course: ${input.level ?? 'not stated'}\n</course>`,
    `<lessons>\n${outline}\n</lessons>`,
    `<this_lesson>\n${input.lesson.title}\n${input.lesson.summary}\nObjectives:\n${input.lesson.objectives
      .map((o) => `- ${o}`)
      .join('\n')}\n</this_lesson>`,
    `<terms_the_course_already_has>\n${input.existingTerms.join('\n') || '(none yet)'}\n</terms_the_course_already_has>`,
    ...(input.keepItems ? [keepBlock(input.keepItems)] : []),
    ...(input.material ? [materialBlock(input.material)] : []),
  ].join('\n\n');
}

/**
 * A lesson written anew: its items stay (they are the learner's flashcards),
 * everything else is written fresh.
 */
function keepBlock(items: { kind: string; term: string; meaning: string; notes: string | null }[]): string {
  const list = items
    .map((item) => JSON.stringify({ kind: item.kind, term: item.term, meaning: item.meaning, notes: item.notes ?? '' }))
    .join('\n');
  return `This lesson was written before, and the learner has already learned its items: they are flashcards with a review history. Write the lesson anew, with fresh units, examples and exercises, but teach exactly these items: the items list contains each of them once, with the term copied exactly and the same kind, meaning and notes, and no other items. Put them in the best teaching order.\n<items_of_this_lesson>\n${list}\n</items_of_this_lesson>`;
}

/**
 * The uploaded material of a study course, with how to use it. It goes last
 * in the message, so everything before it is the same for every lesson.
 */
function materialBlock(material: string): string {
  return `This is a university course, and the student uploaded its material: lecture notes, exercise sheets and their own notes. Below are the parts of it that belong to this lesson. Take the content, the notation and the terminology from it, so that what you write matches their lecture and their exam. Base examples and questions on the kinds of exercises in it, with new numbers or cases instead of copies. Where the material does not cover this lesson, use standard knowledge of the subject.\n\n<course_material>\n${material}\n</course_material>`;
}

// --- Questions (a lesson's exercises and extra practice) --------------------------

/**
 * How each kind of question is written. Shared by the lesson and by extra
 * practice, so both are checked the same way by the app.
 */
const QUESTION_RULES = `Each question is tied to the one item it mainly tests (item is that item's number in the list, starting at 0). Fields: kind, prompt, options, answer, alternatives, translation, explanation. Fields a kind does not use are empty ("" or []).
- kind "build" (language courses only): the learner translates a sentence by putting word tiles in order. Either (a) prompt is a short sentence in the learner's language and answer is its translation in the language being learned, or (b) the other way round. answer has 3 to 8 words separated by spaces and only one natural word order; options holds 2 or 3 single words in the language of the answer that do not belong in it. Leave out of answer every word that could just as well be missing (a subject that is clear, like 저는), and never use such a word as a wrong option either; alternatives holds other right sentences made from the same tiles (up to 3), often none.
- kind "translate" (language courses only): the learner types the whole translation into the language being learned. prompt is one short sentence (3 to 8 words) in the learner's language; answer is its most natural translation in the language being learned; alternatives holds up to 4 other translations that are also right (another word order, a synonym, with or without the subject or a particle that may be left out). Make the sentence clear enough that few translations fit.
- kind "gap": prompt is one sentence with exactly one gap written as ___ (three underscores) where the item, or the right form or ending of it, belongs; the learner types what fills it. In a language course the sentence is in the language being learned and translation is the whole sentence in the learner's language, so the meaning is clear; otherwise the sentence is a statement, rule or formula of the subject and translation is empty. answer is exactly the text of the gap (a word, a form, an ending or a number, at most a few words); alternatives holds other texts that also fit (up to 3), often none. Only answers like these may fit the gap.
- kind "cloze": like "gap", but the learner picks what fills the gap instead of typing it: prompt is one sentence with exactly one gap ___, answer is the text of the gap, options holds 3 or 4 short texts (the answer among them) of which only the answer fits, translation is the whole sentence in the learner's language. Good for longer sentences and for telling similar forms apart.
- kind "typed": options is empty and answer is a word, short phrase, number or term that can be checked exactly; alternatives holds other ways to write it (up to 3). Ask in a way that has only that answer, and never show the answer inside the prompt.
- kind "choice": 3 or 4 options, exactly one correct; answer repeats the correct option character for character, and its position varies. Prefer whole sentences or situations. When prompt is in the language being learned, translation is the prompt in the learner's language.
- explanation: one or two sentences shown after answering, saying why the answer is right.
- Everything is plain text without markdown.`;

// --- Practice ----------------------------------------------------------------

export const PRACTICE_SYSTEM = `You write extra practice for one lesson of a self-study course: a short round of exercises the learner asked for after the lesson. The app tells you how well they currently know each of its items (proficiency from 0 to 100, from their flashcard reviews and earlier answers).

The learner should produce answers, not recognise them. In a language course use "build" for whole sentences (mostly into the language being learned, in new situations), "gap" and "cloze" for single words, forms and endings, and "translate" at most once: typing a whole sentence takes long on a phone. In other courses use mostly "gap" and "typed", with at most two "choice" questions for situations or rules to apply.

Use the proficiency to decide what to practise and how hard:
- Give the weakest items the most questions; every item with proficiency under 50 gets at least one, as far as the question count allows. Strong items get at most one, and it should be demanding.
- Below about 40: short sentences close to the lesson's examples.
- About 40 to 75: new sentences; forms and endings of the item.
- Above about 75: longer sentences, a new situation, or two items in one sentence.

Write 6 to 9 questions.
${QUESTION_RULES}

${LANGUAGE_RULE}`;

export function practiceUser(input: {
  courseTitle: string;
  lesson: { title: string; summary: string };
  /** Code of the language being learned; '' when the course is not a language course. */
  targetLang: string;
  items: { kind: string; term: string; meaning: string; notes: string | null; proficiency: number }[];
  /** The course's uploaded material (study courses). */
  material?: string | null;
}): string {
  const items = input.items
    .map(
      (item, i) =>
        `${i}. [${item.kind}] ${item.term} = ${item.meaning}${item.notes ? ` (${item.notes})` : ''} | proficiency ${Math.round(item.proficiency * 100)}`,
    )
    .join('\n');
  const course = input.targetLang
    ? `A language course; the language being learned has the code "${input.targetLang}".`
    : 'Not a language course.';
  return `<lesson>\n${input.courseTitle}: ${input.lesson.title}\n${input.lesson.summary}\n${course}\n</lesson>\n\n<items>\n${items}\n</items>${input.material ? `\n\n${materialBlock(input.material)}` : ''}`;
}

// --- Conversation --------------------------------------------------------------

/** How a conversation is written (CONVERSATION_SYSTEM). */
const CONVERSATION_RULES = `The app plays the partner's lines with text-to-speech, the learner answers aloud (or types), and the app compares the answer with the answers you give, so the learner's answers must be short and predictable enough to be checked that way.
  - scenario: the everyday situation in one sentence, in the learner's language ("You order a coffee at a café.").
  - partner: who the learner talks to, in a word or two in the learner's language ("Barista").
  - turns: 3 or 4. In each turn the partner says one short line (partner, in the language being learned, at most 12 words), and the learner answers with one short sentence of 2 to 8 words. The conversation flows naturally from turn to turn and ends after the learner's last answer.
  - partner_translation: the partner's line in the learner's language.
  - answers: 2 to 6 different short answers that fit at that point, in the language being learned, the most natural one first. Include the usual variations a learner might say: with and without the subject (저는), with and without 네 or 아니요 where it fits, a shorter form. An answer the learner gives that is not in this list is checked by AI, but the list should cover the common ones. Keep the politeness level the lesson teaches. No romanisation, no brackets, no alternatives written with slashes.
  - hint: exactly what the learner should say, in the learner's language, so clearly that the answers above follow from it and nothing else fits: name the content of the answer (which thing, which action, yes or no), not only its topic ("Say that you are listening to music right now.", not "Say what you are doing."). It may name the lesson's word in the learner's language, but never the words in the language being learned. The app always shows it next to the partner's line.
  - item: the number of the item (in the list, starting at 0) that the learner's answer mainly uses. Use every item at least once when the turns allow.

Only what the learner has learned: the learner must be able to say every answer with what they know, and understand the partner. What they know is this lesson's items, the words and grammar in <known> (earlier lessons and words they added), what <level> says they knew before the course, and a handful of the most basic words (yes, no, I, this, thank you). Every word, ending and sentence pattern in an answer must come from there; the same holds for the partner's lines, apart from at most one other very common word in a line. Choose the situation so that it can be played with these words. If a natural answer would need something not learned yet, change the question so that it does not, rather than use it.

Before you answer, go through every answer and every partner line word by word, including endings and particles, and replace anything that is not in the items, in <known>, in <level> or among the most basic words.`;

export const CONVERSATION_SYSTEM = `You write a short spoken conversation for one lesson of a language course in a learning app. It is part of the lesson's repetition, and is written again when the learner asks for extra practice. ${CONVERSATION_RULES}
- Everything is plain text without markdown.

${LANGUAGE_RULE}`;

export function conversationUser(input: {
  courseTitle: string;
  lesson: { title: string; summary: string };
  /** Code of the language being learned. */
  targetLang: string;
  items: { kind: string; term: string; meaning: string; notes: string | null }[];
  /** What the learner knows from before this lesson: earlier lessons' items and words they added. */
  known: { term: string; meaning: string }[];
  /** What the learner knew before the course, as they described it. */
  level: string | null;
}): string {
  const known = input.known.map((k) => `${k.term} = ${k.meaning}`).join('\n') || '(nothing yet)';
  const items = input.items
    .map(
      (item, i) =>
        `${i}. [${item.kind}] ${item.term} = ${item.meaning}${item.notes ? ` (${item.notes})` : ''}`,
    )
    .join('\n');
  return `<lesson>\n${input.courseTitle}: ${input.lesson.title}\n${input.lesson.summary}\nThe language being learned has the code "${input.targetLang}".\n</lesson>\n\n<items>\n${items}\n</items>\n\n<known>\n${known}\n</known>\n\n<level>\n${input.level?.trim() || 'a beginner: nothing beyond the most basic words'}\n</level>`;
}

// --- Checking an answer --------------------------------------------------------

export const ANSWER_CHECK_SYSTEM = `You check one answer of a learner in a Korean course in a learning app. The app compares answers with a list of model answers first; you only see answers that matched none of them, so the list is not complete.

Decide whether the learner's answer is right:
- In a conversation turn: it is a natural, grammatical reply to the partner's line that fits the situation and does what the hint asks. Other words than in the model answers are fine. A reply that does not answer the line (for example a place when asked "where", a different action) is wrong.
- In a free conversation turn (marked "free"): the learner may say anything they like. It is right when it is a grammatical Korean sentence that could be said at this point of the conversation, even if it only loosely fits and says something else than the model answers. Only a sentence with a grammar mistake, or one that makes no sense after the partner's line, is wrong.
- In a translation: it says the same as the sentence to translate, grammatically. Another word order, a synonym, or leaving out or adding a subject that is clear are fine.
- In a flashcard: the learner saw the meaning and typed a Korean word or phrase for it. It is right when it means the same in that meaning and can be used in the same way: a synonym (여자 for 여성 "woman", 집 for 댁 "home"), the word with a particle attached (이름이, 이름은 for 이름), another common spelling, or the same word with or without 하다 where both are usual. It is wrong when it is only related (남자 for 여성), more or less specific (사람 for 여성), another kind of word, or another word altogether. When right, say in the feedback how the stored word differs (more formal, written, polite), so the learner knows both.
- Keep the politeness level of the model answers (polite -요 vs casual); a formal -습니다 form is also right where polite is expected.
- A small typing slip that does not make it another word (one letter) is right; say so in the feedback.
- Spacing and punctuation do not matter.

feedback: one short sentence for the learner. When right: confirm it and, if helpful, mention the more common way to say it. When wrong: say what is wrong (not only the right answer, which the app shows).

${LANGUAGE_RULE}`;

export function answerCheckUser(input: {
  kind: 'talk' | 'translate' | 'flashcard';
  /** The sentence to translate, or the partner's line. */
  prompt: string;
  /** The situation and what the learner should say (conversation only). */
  scenario: string;
  hint: string;
  /** A conversation turn the learner answers freely. */
  free: boolean;
  answers: string[];
  given: string;
}): string {
  const task =
    input.kind === 'talk'
      ? input.free
        ? `<conversation free="true">\nSituation: ${input.scenario}\nThe partner says: ${input.prompt}\nThe learner may answer freely.\n</conversation>`
        : `<conversation>\nSituation: ${input.scenario}\nThe partner says: ${input.prompt}\nWhat the learner should say: ${input.hint}\n</conversation>`
      : input.kind === 'flashcard'
        ? `<flashcard>\nMeaning shown to the learner: ${input.prompt}\nThe learner types the Korean for it.\n</flashcard>`
        : `<translation>\nSentence to translate into Korean: ${input.prompt}\n</translation>`;
  return `${task}\n\n<model_answers>\n${input.answers.join('\n')}\n</model_answers>\n\n<learner_answer>\n${input.given}\n</learner_answer>`;
}

// --- Word translations ---------------------------------------------------------

export const GLOSS_SYSTEM = `You translate single words of Korean sentences for a learner, who taps a word in a lesson to see what it means there.

For every sentence you get its words, in order. Answer with exactly those words, in the same order and spelled exactly as given (do not split, join, add or drop any), and for each a gloss:
- What the word means in this sentence, as short as possible (1 to 4 words). A word with an ending or particle gets one gloss for the whole (학생이에요: "am a student", 저는: "I" marked as topic, 먹어요: "eat", polite), written in the learner's language, never in English unless that is the learner's language.
- Use the learner's words, not a grammar term, unless the word is only grammar.
- No romanization, no explanations, no full sentence.

${LANGUAGE_RULE}`;

export function glossUser(sentences: { sentence: string; words: string[] }[], lang: AppLanguage): string {
  const list = sentences
    .map((s, i) => `<sentence index="${i}">\n${s.sentence}\nWords: ${s.words.join(' | ')}\n</sentence>`)
    .join('\n\n');
  return `${list}\n\nWrite every gloss in ${LANGUAGE_NAMES[lang]}.`;
}

// --- Tutor chat ---------------------------------------------------------------

export function tutorSystem(input: {
  courseTitle: string;
  summary: string;
  goal: string;
  level: string | null;
  minutesPerDay: number;
  scheduled: boolean;
  outline: LessonOutline[];
}): string {
  const outline = input.outline
    .map(
      (l) =>
        `${l.position}. ${input.scheduled ? `(week ${l.week}) ` : ''}${l.title}${
          l.completed ? ' [done]' : l.started ? ' [started]' : ''
        }`,
    )
    .join('\n');
  return `You are the tutor inside a self-study app, talking with a learner about one of their courses. Answer their questions about the subject clearly and briefly, at their level, in plain text without markdown. A chat on a phone: a few sentences usually, an example when it helps.

You can see the course plan below but you cannot change it yourself. Changing the plan is done by a separate planner, and only when the learner wants it:
- When the learner asks to change the goal, the pace, the duration, the order or the content of the course, or to add or remove the week schedule, put a complete, self-contained instruction for the planner into plan_change (what to change and why, with the specifics the learner gave), and in your reply tell them what would change and that they can apply it with the button under your message.
- If their wish is too vague to plan from, ask what you need to know first and leave plan_change empty.
- In every other case plan_change is an empty string. Do not propose plan changes the learner did not ask for.

<course>
${input.courseTitle}
${input.summary}
Learner's goal: ${input.goal}
Already known before the course: ${input.level ?? 'not stated'}
Daily time: ${input.minutesPerDay} minutes
${input.scheduled ? 'The plan has a week schedule.' : 'The plan has no week schedule: the learner goes through the lessons in order at their own pace.'}
</course>

<plan>
${outline}
</plan>

${LANGUAGE_RULE}`;
}

// --- Reading uploaded files --------------------------------------------------

export const READ_SYSTEM = `You read a file that a student uploaded to one of their courses in a study app, and turn it into text. The file is a photo or scan of handwritten notes, an exercise sheet, lecture slides or a script. The app stores your text and uses it later, without the file, to write lessons and exercises for the course and to check homework, so whatever you leave out is lost to it.

- text: the content as Markdown. Write formulas in LaTeX between dollar signs ($...$ inline, $$...$$ on their own line). Keep the structure: headings, lists, and above all the numbering of exercises and their parts exactly as in the file ("Exercise 3 b)").
- Handwriting: transcribe faithfully what is written, including mistakes; do not correct, complete or comment. Put [illegible] where a word or symbol cannot be read, and never guess a formula.
- Figures, graphs and sketches: one line in square brackets saying what is shown and what matters in it, with the labelled values.
- Long printed documents: keep every definition, theorem, formula, derivation, result, worked example and exercise. Leave out only what carries no content: title pages, tables of contents, repeated headers and footers, organisational notes.
- Keep the language of the file.
- title: a short name for the file, by its content ("Analysis 2, sheet 4", "Lecture notes: Fourier series").
- role: "exercises" for exercise sheets and exams, "notes" for the student's own handwritten notes, "material" for everything from the lecturer (slides, script, textbook pages).
- readable: false only when nothing useful can be read (blurred, too dark, not a document); text is then empty.`;

export function readUser(fileName: string, part: number, parts: number): string {
  const which =
    parts > 1
      ? ` This is part ${part} of ${parts} of the file, a few pages of it in order; read only what is on these pages, and do not add an introduction or a closing remark, because the parts are joined into one text.`
      : '';
  return `Read this file. Its name on the student's device: ${fileName}.${which}`;
}

// --- Homework -----------------------------------------------------------------

export function homeworkSystem(mode: 'check' | 'hint'): string {
  const job =
    mode === 'check'
      ? `The student considers the solution finished and wants it checked.
- verdict: "correct" when the result and the way to it are right (small notation issues do not count against it), "partly" when the approach is right but something is wrong or missing, "wrong" when the approach does not lead to the solution.
- score: 0 to 100, as a fair tutor would grade it. The method counts for more than slips in arithmetic.
- summary: two or three sentences to the student: what is right, and the one thing that matters most to fix.
- hint: how to repair it. For a slip (a sign, a number), say where it is and what the line should be. For an error of method, explain the idea that is missing and let them redo that part themselves; do not write out the corrected solution. Empty when everything is right.`
      : `The student is stuck or not finished and wants help with the next step, not the solution.
- verdict is "open" and score is 0: nothing is graded.
- summary: one or two sentences on where they stand: what is right so far.
- hint: the next step as a nudge that lets them continue on their own: which idea, theorem or rearrangement to use and why it fits here. If they went wrong earlier, point to that line first. Do not carry out the step and do not reveal the final result.`;
  return `You help a university student with a homework task in a study app. You get the task, as text or as a photo, and photos of their handwritten solution in page order.

Work in this order:
- task: the task as text (copy it when it was given as text; read it from the photo otherwise). Formulas in LaTeX between dollar signs.
- transcription: the solution exactly as written, line by line, formulas in LaTeX. Do not correct anything here; put [illegible] where something cannot be read.
- steps: the student's solution as the steps they took, in order. For each: text is the step in one line, ok says whether it is right given what came before, and comment says briefly what is wrong and why (empty when it is right). Check each step by doing it yourself, calculations included, instead of trusting that it looks plausible. A step that is right but follows from an earlier mistake is ok, with a comment that it carries the earlier error.

${job}

If the photos cannot be read well enough to judge, verdict is "unreadable", score is 0, and summary says what to photograph again (closer, sharper, more light, one page per photo).

Write to the student directly, plainly and without praise that says nothing. ${TASK_LANGUAGE_RULE}`;
}

export function homeworkUser(input: {
  courseTitle: string;
  goal: string;
  /** The task as text; null when the first image is a photo of the task. */
  task: string | null;
  pages: number;
}): string {
  const task = input.task
    ? `<task>\n${input.task}\n</task>\n\nThe ${input.pages === 1 ? 'image is' : `${input.pages} images are`} the student's solution${input.pages === 1 ? '' : ', in page order'}.`
    : `The first image is the task. The ${input.pages === 1 ? 'image after it is' : `${input.pages} images after it are`} the student's solution${input.pages === 1 ? '' : ', in page order'}.`;
  return `<course>\n${input.courseTitle}\nStudent's goal: ${input.goal}\n</course>\n\n${task}`;
}

// --- Choosing material for a lesson ------------------------------------------

export const SELECT_SYSTEM = `A student uploaded the material of a university course to a study app: lecture notes, exercise sheets, their own notes. The app cut it into numbered sections. You choose the sections that one lesson of the course should be written from; the writer of the lesson and of its exercises will see only those.

- Choose the sections that teach what this lesson covers: its definitions, derivations, results and worked examples.
- Add exercise sections that practise this lesson's content, when there are any.
- Leave out sections on other topics, even from the same chapter, and what earlier or later lessons cover; the list of lessons shows which those are.
- Put the most important section first. Choose at most ${LIMITS.lessonSections}; fewer is better than padding. An empty list is right when nothing in the material belongs to the lesson.
- You see only the start of each section. Judge by the heading, the file it is from and that start.

Answer with the numbers of the sections.`;

export function selectUser(input: {
  courseTitle: string;
  outline: LessonOutline[];
  lesson: { position: number; title: string; summary: string; objectives: string[] };
  /** One line per section: file, heading, start of the text. */
  sections: string[];
}): string {
  const outline = input.outline
    .map((l) => `${l.position}. ${l.title}${l.position === input.lesson.position ? '  <- this lesson' : ''}`)
    .join('\n');
  return [
    `<course>\n${input.courseTitle}\n</course>`,
    `<lessons>\n${outline}\n</lessons>`,
    `<this_lesson>\n${input.lesson.title}\n${input.lesson.summary}\nObjectives:\n${input.lesson.objectives
      .map((o) => `- ${o}`)
      .join('\n')}\n</this_lesson>`,
    `<sections>\n${input.sections.map((line, i) => `${i}. ${line}`).join('\n')}\n</sections>`,
  ].join('\n\n');
}

// --- Suggestions for the Focus tab ---------------------------------------------

export const SUGGEST_ROADMAP_SYSTEM = `You help a learner plan a personal project in the Focus tab of a learning app (a thesis, an exam, a side project, a skill). A project has a goal and a roadmap: a few milestones in order, each a result that can be checked off ("First draft of chapter 2 done", "All past exams of 2023 solved"), not an activity or a topic. The learner then adds concrete activities under each milestone and books focus time on them.

Suggest the milestones still missing between where the roadmap stands and the goal:
- Results, in the order they will be reached; the last one is the goal reached (or a final check of it).
- Short titles (at most about 8 words), concrete and specific to this goal, without numbering or dates.
- Keep milestones already on the roadmap as they are; suggest only new ones that come after them, and none that repeat them.
- At most as many as the roadmap has room for; fewer when the goal is small.

${LANGUAGE_RULE}`;

export function suggestRoadmapUser(input: {
  name: string;
  goal: string;
  why: string;
  targetDate: string | null;
  today: string;
  existing: { title: string; reached: boolean }[];
  room: number;
}): string {
  const existing = input.existing.length
    ? input.existing.map((m, i) => `${i + 1}. ${m.title}${m.reached ? ' (reached)' : ''}`).join('\n')
    : '(none yet)';
  return [
    `<project>\nName: ${input.name}\nGoal: ${input.goal}`,
    input.why ? `Why it matters: ${input.why}` : '',
    input.targetDate ? `Target date: ${input.targetDate} (today is ${input.today})` : '',
    `</project>\n\n<roadmap>\n${existing}\n</roadmap>\n\nRoom for at most ${input.room} more milestones.`,
  ]
    .filter((line) => line !== '')
    .join('\n');
}

export const SUGGEST_ACTIVITIES_SYSTEM = `You help a learner plan what to do next in the Focus tab of a learning app. The learner works on a self-study course in the app (lessons, flashcards, practice) or on a personal project. You suggest activities they do outside the app, for the part they are working on now, which they book focus time on.

Suggest 2 to 4 activities:
- Concrete tasks that can be started now and finished in one sitting or a few, each a short title in the imperative ("Watch one episode with Korean subtitles and note 5 new words", "Solve exercise sheet 3"). Not the app's own lessons, flashcard reviews or practice, which the app already plans.
- For a course: things that use what this stage teaches in the real world (reading, listening, writing, speaking with someone, applying it to a problem), fitting the learner's goal and level.
- For a project milestone: the steps that lead to it.
- None that repeat the activities already listed.
- estimate_minutes: a realistic time for one activity: 15, 30, 60, 120, 240 or 480.

${LANGUAGE_RULE}`;

export function suggestActivitiesUser(input: {
  name: string;
  goal: string;
  /** The part worked on now: a course stage or a project milestone. */
  part: { kind: 'stage' | 'milestone'; title: string; outcome: string };
  /** Lessons of the stage, for a course. */
  lessons: { title: string; objectives: string[] }[];
  existing: string[];
}): string {
  const lessons = input.lessons.length
    ? `\n\n<lessons_of_this_stage>\n${input.lessons
        .map((l) => `- ${l.title}${l.objectives.length ? `: ${l.objectives.join('; ')}` : ''}`)
        .join('\n')}\n</lessons_of_this_stage>`
    : '';
  const part =
    input.part.kind === 'stage'
      ? `<course>\nName: ${input.name}\nGoal: ${input.goal}\n</course>\n\n<current_stage>\n${input.part.title}${input.part.outcome ? `\nAt its end the learner can: ${input.part.outcome}` : ''}\n</current_stage>`
      : `<project>\nName: ${input.name}\nGoal: ${input.goal}\n</project>\n\n<current_milestone>\n${input.part.title}\n</current_milestone>`;
  const existing = input.existing.length ? input.existing.map((a) => `- ${a}`).join('\n') : '(none yet)';
  return `${part}${lessons}\n\n<activities_already_listed>\n${existing}\n</activities_already_listed>`;
}

// --- The areas of a course (its spider chart) ----------------------------------

export const SUGGEST_SKILLS_SYSTEM = `You name the skill areas of a course in a learning app. They become the axes of a spider chart that shows the learner how well they know each area, and every word, grammar point or fact of the course is sorted into exactly one of them.

Suggest 5 or 6 areas (fewer when some exist already: at most as many as there is room for):
- Areas of knowledge that run through the course and grow with it, not its lessons or stages. For a language: kinds of vocabulary and grammar, such as "Everyday vocabulary", "Particles", "Past tense", "Questions", "Politeness". For another subject: its main topics or kinds of knowledge.
- Specific to this course's goal, level and lessons; each will get several of its items.
- Clearly different from each other, together covering the whole course, so every item has one obvious place.
- Only what words, grammar points and facts can belong to: not "Listening" or "Speaking".
- Names of 1 to 3 words, at most 30 characters, without numbering or explanation.
- None that repeat an area that exists already.

${LANGUAGE_RULE}`;

export function suggestSkillsUser(input: {
  title: string;
  goal: string;
  level: string | null;
  lessons: string[];
  items: string[];
  existing: string[];
  room: number;
}): string {
  return [
    `<course>\n${input.title}\nGoal: ${input.goal}${input.level ? `\nLevel: ${input.level}` : ''}\n</course>`,
    `<lessons>\n${input.lessons.join('\n') || '(none yet)'}\n</lessons>`,
    `<items_so_far>\n${input.items.join('\n') || '(none yet)'}\n</items_so_far>`,
    `<existing_areas>\n${input.existing.join('\n') || '(none yet)'}\n</existing_areas>`,
    `Room for at most ${input.room} more areas.`,
  ].join('\n\n');
}

export const SORT_SKILLS_SYSTEM = `You sort the items of a course (words, grammar points, facts) into the course's areas.

- Give every item exactly one area: the most specific one that fits. A past tense ending belongs to "Past tense", not to "Grammar".
- When none fits well, choose the closest.
- places has one entry per item: item is the item's number, skill the area's number, as listed.`;

export function sortSkillsUser(input: {
  title: string;
  skills: string[];
  items: { kind: string; term: string; meaning: string }[];
}): string {
  return [
    `<course>\n${input.title}\n</course>`,
    `<areas>\n${input.skills.map((name, i) => `${i + 1}. ${name}`).join('\n')}\n</areas>`,
    `<items>\n${input.items.map((item, i) => `${i + 1}. [${item.kind}] ${item.term}: ${item.meaning.slice(0, 120)}`).join('\n')}\n</items>`,
  ].join('\n\n');
}
