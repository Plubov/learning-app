/**
 * The shapes of everything the AI produces for courses, with a validator for
 * each (CLAUDE.md rule 5: AI output is validated before it is stored).
 *
 * This file is shared: the Edge Function imports it to check model output,
 * and the app imports the types (through src/lib/course-content.ts) to read
 * the stored result. It must therefore stay free of imports and of anything
 * that exists only in Deno or only in React Native.
 *
 * Each *_SCHEMA constant is a JSON Schema handed to the model so it answers
 * in that shape. A JSON Schema cannot express every rule (lengths, "the
 * answer is one of the options"), so the validate* functions check again and
 * also clean the text (Unicode NFC, trimmed).
 */

export type Subject = 'language' | 'science' | 'general';
export type ItemKind = 'vocab' | 'grammar' | 'fact' | 'concept' | 'method';

export type CoursePlan = {
  title: string;
  summary: string;
  subject: Subject;
  /** ISO 639-1 code of the language being learned; '' unless subject is 'language'. */
  target_lang: string;
  /** false when the learner wants no week schedule; every lesson's week is then the same. */
  scheduled: boolean;
  /** The roadmap: a few stages, each with what the learner can do at its end. */
  stages: { title: string; outcome: string }[];
  lessons: {
    title: string;
    summary: string;
    objectives: string[];
    /** Timeline: week of the course, starting at 1. */
    week: number;
    /** Index into stages. */
    stage: number;
  }[];
};

/**
 * A piece of a step's text. `target` marks text in the language being
 * learned, so the app can read each piece aloud with the right voice.
 */
export type StepPart = { text: string; target: boolean };

/**
 * One card of a lesson's introduction, shown (and read aloud) on its own: a
 * headline, the idea in one sentence (`parts`) and one example.
 * Lessons prepared before the cards existed have steps with `parts` only.
 */
export type LessonStep = {
  /** The idea in a few words. */
  title?: string;
  parts: StepPart[];
  /** `text` is the example itself, `note` its translation or what it shows ('' when none). */
  example?: { text: string; note: string } | null;
};

/**
 * The kinds of exercise. Active ones, where the learner produces the answer:
 *   build      put word tiles in order to translate a sentence, in either
 *              direction (language courses)
 *   gap        a sentence with one gap ("___"); the learner types what fills it
 *   translate  type the whole translation of a sentence (language courses)
 *   typed      type a word, phrase or short answer
 * Passive ones, used sparingly since lessons were rewritten (2026-12-11):
 *   choice     pick one of the options
 *   cloze      a gap filled by picking one of the options (older lessons)
 */
export type QuestionKind = 'choice' | 'typed' | 'build' | 'cloze' | 'gap' | 'translate';
export const QUESTION_KINDS: readonly QuestionKind[] = ['choice', 'typed', 'build', 'cloze', 'gap', 'translate'];
/**
 * The kinds a lesson and its practice are written with: active ones, so the
 * learner makes sentences instead of recognising them. Outside languages a
 * few "choice" questions remain for situations and rules.
 */
export const ACTIVE_KINDS: Record<Subject, readonly QuestionKind[]> = {
  language: ['build', 'gap', 'cloze', 'translate'],
  science: ['gap', 'typed', 'choice'],
  general: ['gap', 'typed', 'choice'],
};

/** A question as the model writes it: it points at an item by list position. */
export type Question = {
  item: number;
  kind: QuestionKind;
  /** For 'cloze' a sentence with exactly one gap, written "___". */
  prompt: string;
  /**
   * 3 or 4 options for 'choice', 2 to 4 for 'cloze' (the answer among them);
   * empty for 'typed'; extra wrong words for 'build'.
   */
  options: string[];
  answer: string;
  /**
   * The sentence in the learner's language: for 'cloze' and 'gap' the whole
   * sentence, for 'choice' a prompt in the language being learned; ''
   * otherwise. Missing in questions written before 2026-11-27.
   */
  translation?: string;
  /**
   * 'gap', 'translate' and 'typed': other answers that are also right
   * (another word order, a synonym), besides `answer`. Missing in questions
   * written before 2026-12-11.
   */
  alternatives?: string[];
  explanation: string;
};

/** Practice as the model writes it. */
export type Practice = { questions: Question[] };

/** Practice as stored on the lesson: questions carry the item's id. */
export type StoredPractice = {
  questions: (Omit<Question, 'item'> & { item_id: string })[];
};

/** A lesson's own exercise as stored: it names its item by the term (items get ids only when saved). */
export type LessonDrill = Omit<Question, 'item'> & { term: string };

/**
 * How a new item is introduced. 'word': like a flashcard, the word large with
 * its meaning, then an example sentence. 'idea': a grammar point, concept or
 * method, explained in one sentence with a headline, then an example.
 */
export type UnitStyle = 'word' | 'idea';
export const UNIT_STYLES: readonly UnitStyle[] = ['word', 'idea'];

/**
 * One new thing of a lesson, taught and then used at once: the card that
 * introduces it, with an example, followed by 1 or 2 active exercises that
 * make the learner use it in a sentence.
 */
export type LessonUnit = {
  /** The item it introduces (list position). */
  item: number;
  style: UnitStyle;
  /** 'idea': the idea in a few words; 'word': '' (the word itself is the headline). */
  title: string;
  /** The explanation in one sentence; for a word a short usage note, or none. */
  parts: StepPart[];
  /** An example sentence using the item; `note` is its translation or what it shows. */
  example: { text: string; note: string };
  exercises: Question[];
};

/**
 * A lesson as the model writes it (since 2026-12-11). The app runs it as one
 * session: each unit (introduction, example, exercises), then repetition of
 * everything (the review exercises and the conversation, mixed), then a
 * short final test.
 */
export type LessonContent = {
  /** ISO 639-1 code of the language the explanation is written in (the learner's). */
  lang: string;
  items: { kind: ItemKind; term: string; meaning: string; notes: string }[];
  /** In teaching order; every item has exactly one unit. */
  units: LessonUnit[];
  /** Repetition after all units: exercises across the lesson's items. */
  review: Question[];
  /** The final test. */
  test: Question[];
};

/** A unit as stored on the lesson: it names its item by the term (items get ids only when saved). */
export type StoredUnit = Omit<LessonUnit, 'item' | 'exercises'> & { term: string; exercises: LessonDrill[] };

/** The part of LessonContent kept in lessons.explanation (items and conversation have their own place). */
export type LessonRun = {
  version: 3;
  lang: string;
  units: StoredUnit[];
  review: LessonDrill[];
  test: LessonDrill[];
};

/**
 * What lessons.explanation holds, by when the lesson was prepared:
 *   - since 2026-12-11: a LessonRun;
 *   - before: introduction cards (`steps`), key points and, since
 *     2026-11-27, drills;
 *   - before the cards: one text, `intro`.
 * src/lib/lesson-flow.ts reads all three.
 */
export type LessonExplanation =
  | LessonRun
  | { lang: string; steps: LessonStep[]; key_points: string[]; drills?: LessonDrill[] }
  | { intro: string; key_points: string[] };

/** Whether a stored explanation is a lesson written since 2026-12-11. */
export function isLessonRun(explanation: LessonExplanation): explanation is LessonRun {
  return 'units' in explanation;
}

/**
 * A simulated conversation for one lesson of a language course: in every
 * turn the partner says one line and the learner answers, by speaking or
 * typing. The app checks the answer against `answers` itself.
 */
export type Conversation = {
  /** The situation, in the learner's language ("You order a coffee at a café."). */
  scenario: string;
  /** Who the learner talks to, in the learner's language ("Barista"). */
  partner: string;
  turns: {
    /** The item the learner's answer mainly uses (list position). */
    item: number;
    /** What the partner says, in the language being learned. */
    partner: string;
    /** The same in the learner's language. */
    partner_translation: string;
    /** 1 to 3 short answers that fit, in the language being learned; the first is the model answer. */
    answers: string[];
    /** What to answer, in the learner's language, without the words themselves. */
    hint: string;
  }[];
};

/** A conversation as stored on the lesson: turns carry the item's id. */
export type StoredConversation = Omit<Conversation, 'turns'> & {
  turns: (Omit<Conversation['turns'][number], 'item'> & { item_id: string })[];
};

export type TutorReply = {
  reply: string;
  /** Instruction for the planner when the learner wants the plan changed; '' otherwise. */
  plan_change: string;
};

export type SourceRole = 'material' | 'exercises' | 'notes';
export const SOURCE_ROLES: readonly SourceRole[] = ['material', 'exercises', 'notes'];

/** An uploaded file (scan, photo, PDF) as AI read it. */
export type MaterialReading = {
  title: string;
  role: SourceRole;
  /** The content as Markdown, formulas in LaTeX; '' when nothing could be read. */
  text: string;
  readable: boolean;
};

/**
 * correct / partly / wrong: the graded outcome. unreadable: the photos could
 * not be read. open: not graded, because the learner asked for a hint.
 */
export type HomeworkVerdict = 'correct' | 'partly' | 'wrong' | 'unreadable' | 'open';
export const HOMEWORK_VERDICTS: readonly HomeworkVerdict[] = [
  'correct',
  'partly',
  'wrong',
  'unreadable',
  'open',
];
export type HomeworkMode = 'check' | 'hint';

/** What AI found in a handwritten homework solution. */
export type HomeworkCheck = {
  /** The task as text (read from the photo when it was not typed). */
  task: string;
  /** The solution as read from the photos. */
  transcription: string;
  verdict: HomeworkVerdict;
  /** 0 to 100; 0 when not graded. */
  score: number;
  summary: string;
  /** The learner's steps in order, each checked. */
  steps: { text: string; ok: boolean; comment: string }[];
  /** What to do next, without giving the solution away. */
  hint: string;
};

/** The part of HomeworkCheck kept in homework.result. */
export type HomeworkResult = Omit<HomeworkCheck, 'task' | 'transcription'>;

export type Validated<T> = { ok: true; value: T } | { ok: false; error: string };

export const SUBJECTS: readonly Subject[] = ['language', 'science', 'general'];

/** The item kinds a course of each subject may contain. */
export const ITEM_KINDS: Record<Subject, readonly ItemKind[]> = {
  language: ['vocab', 'grammar'],
  science: ['fact', 'concept', 'method'],
  general: ['fact', 'concept', 'method'],
};

export const LIMITS = {
  goal: 2000,
  level: 500,
  /** Pasted course material, in characters (roughly 40,000 words). */
  material: 150_000,
  chatMessage: 4000,
  lessons: 60,
  stages: 8,
  itemsPerLesson: 12,
  /** Text AI reads out of one part of an uploaded file, in characters. */
  reading: 60_000,
  /**
   * All material of a course together, as given to the model for the plan
   * and for each lesson of a study course (roughly 150,000 tokens).
   */
  courseMaterial: 600_000,
  /**
   * Material given to the model for one lesson of a study course, in
   * characters: the sections chosen for the lesson. A course whose whole
   * material is shorter than this gets all of it.
   */
  lessonMaterial: 40_000,
  /** Sections chosen for one lesson. */
  lessonSections: 10,
  /** Photos of one homework solution. */
  solutionPages: 6,
  /** One uploaded file, in bytes (also the Storage bucket's limit). */
  uploadBytes: 10 * 1024 * 1024,
  /** Cards of one lesson's introduction. */
  steps: 6,
  /** Characters of a card's headline. */
  stepTitle: 60,
  /** Characters of a card's sentence. */
  stepText: 200,
  /** Characters of a card's example, and of the note under it. */
  stepExample: 200,
  questions: 10,
  /** A lesson's own sentence exercises. */
  drills: 8,
  /** Turns of a conversation. */
  turns: 8,
  /** Exercises right after a new item is introduced. */
  unitExercises: 2,
  /** Exercises of a lesson's repetition, and of its final test. */
  reviewExercises: 10,
  testExercises: 6,
  term: 120,
} as const;

// --- JSON Schemas given to the model ----------------------------------------

const text = { type: 'string' } as const;
const textList = { type: 'array', items: text } as const;

function object(properties: Record<string, unknown>) {
  return {
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  } as const;
}

export const COURSE_PLAN_SCHEMA = object({
  title: text,
  summary: text,
  subject: { type: 'string', enum: SUBJECTS },
  target_lang: text,
  scheduled: { type: 'boolean' },
  stages: { type: 'array', items: object({ title: text, outcome: text }) },
  lessons: {
    type: 'array',
    items: object({
      title: text,
      summary: text,
      objectives: textList,
      week: { type: 'integer' },
      stage: { type: 'integer' },
    }),
  },
});

function questionSchema(kinds: readonly QuestionKind[]) {
  return object({
    item: { type: 'integer' },
    kind: { type: 'string', enum: kinds },
    prompt: text,
    options: textList,
    answer: text,
    alternatives: textList,
    translation: text,
    explanation: text,
  });
}

const CONVERSATION_OBJECT = object({
  scenario: text,
  partner: text,
  turns: {
    type: 'array',
    items: object({
      item: { type: 'integer' },
      partner: text,
      partner_translation: text,
      answers: textList,
      hint: text,
    }),
  },
});

/** Where an exercise of a lesson belongs (see LessonContent). */
export type ExercisePart = 'unit' | 'review' | 'test';
export const EXERCISE_PARTS: readonly ExercisePart[] = ['unit', 'review', 'test'];

/**
 * The lesson as the model writes it; the kinds of exercise depend on the
 * subject. All exercises are one flat list, each marked with its part: the
 * service compiles the schema into a grammar with a size limit, and a
 * question object nested in units, review and test three times exceeds it.
 * validateLessonContent sorts them into place. For the same reason the
 * conversation is written by a call of its own (CONVERSATION_SCHEMA).
 */
export function lessonContentSchema(subject: Subject) {
  const exercise = object({
    part: { type: 'string', enum: EXERCISE_PARTS },
    ...questionSchema(ACTIVE_KINDS[subject]).properties,
  });
  return object({
    lang: text,
    items: {
      type: 'array',
      items: object({
        kind: { type: 'string', enum: ITEM_KINDS[subject] },
        term: text,
        meaning: text,
        notes: text,
      }),
    },
    units: {
      type: 'array',
      items: object({
        item: { type: 'integer' },
        style: { type: 'string', enum: UNIT_STYLES },
        title: text,
        parts: { type: 'array', items: object({ text, target: { type: 'boolean' } }) },
        example: object({ text, note: text }),
      }),
    },
    exercises: { type: 'array', items: exercise },
  });
}

export function practiceSchema(subject: Subject) {
  return object({ questions: { type: 'array', items: questionSchema(ACTIVE_KINDS[subject]) } });
}

export const CONVERSATION_SCHEMA = CONVERSATION_OBJECT;

export const TUTOR_REPLY_SCHEMA = object({ reply: text, plan_change: text });

export const SECTION_CHOICE_SCHEMA = object({ sections: { type: 'array', items: { type: 'integer' } } });

export const MATERIAL_READING_SCHEMA = object({
  readable: { type: 'boolean' },
  title: text,
  role: { type: 'string', enum: SOURCE_ROLES },
  text,
});

export const HOMEWORK_CHECK_SCHEMA = object({
  task: text,
  transcription: text,
  steps: {
    type: 'array',
    items: object({ text, ok: { type: 'boolean' }, comment: text }),
  },
  verdict: { type: 'string', enum: HOMEWORK_VERDICTS },
  score: { type: 'integer' },
  summary: text,
  hint: text,
});

// --- Validators --------------------------------------------------------------

/** Thrown inside a validator; turned into {ok: false} by run(). */
class Invalid extends Error {}

function run<T>(build: () => T): Validated<T> {
  try {
    return { ok: true, value: build() };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.message };
    throw error;
  }
}

function record(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Invalid(`${where} is not an object`);
  }
  return value as Record<string, unknown>;
}

function list(value: unknown, where: string, min: number, max: number): unknown[] {
  if (!Array.isArray(value)) throw new Invalid(`${where} is not a list`);
  if (value.length < min || value.length > max) {
    throw new Invalid(`${where} has ${value.length} entries, expected ${min} to ${max}`);
  }
  return value;
}

/** A string, cleaned (NFC, trimmed). `max` is in characters; min 1 unless `optional`. */
function str(value: unknown, where: string, max: number, optional = false): string {
  if (typeof value !== 'string') throw new Invalid(`${where} is not text`);
  const cleaned = value.normalize('NFC').trim();
  if (cleaned === '' && !optional) throw new Invalid(`${where} is empty`);
  if (cleaned.length > max) throw new Invalid(`${where} is longer than ${max} characters`);
  return cleaned;
}

function int(value: unknown, where: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Invalid(`${where} is not a whole number from ${min} to ${max}`);
  }
  return value;
}

function oneOf<T extends string>(value: unknown, where: string, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new Invalid(`${where} is not one of ${allowed.join(', ')}`);
  }
  return value as T;
}

function strings(value: unknown, where: string, min: number, max: number, maxLength: number) {
  return list(value, where, min, max).map((entry, i) => str(entry, `${where}[${i}]`, maxLength));
}

/**
 * @param minWeek the first week new lessons may be planned for (1 for a new
 *   course; later when lessons already studied are kept).
 */
export function validateCoursePlan(value: unknown, minWeek = 1): Validated<CoursePlan> {
  return run(() => {
    const plan = record(value, 'plan');
    const subject = oneOf(plan.subject, 'subject', SUBJECTS);
    const targetLang = str(plan.target_lang, 'target_lang', 8, true).toLowerCase();
    if (subject === 'language' && !/^[a-z]{2,3}$/.test(targetLang)) {
      throw new Invalid('target_lang is not a language code');
    }
    const stages = list(plan.stages, 'stages', 1, LIMITS.stages).map((entry, i) => {
      const stage = record(entry, `stages[${i}]`);
      return {
        title: str(stage.title, `stages[${i}].title`, 120),
        outcome: str(stage.outcome, `stages[${i}].outcome`, 400),
      };
    });
    if (typeof plan.scheduled !== 'boolean') throw new Invalid('scheduled is not true or false');
    const scheduled = plan.scheduled;
    let week = minWeek;
    let stageIndex = 0;
    const lessons = list(plan.lessons, 'lessons', 1, LIMITS.lessons).map((entry, i) => {
      const where = `lessons[${i}]`;
      const lesson = record(entry, where);
      const result = {
        title: str(lesson.title, `${where}.title`, 120),
        summary: str(lesson.summary, `${where}.summary`, 600),
        objectives: strings(lesson.objectives, `${where}.objectives`, 1, 6, 300),
        // Without a schedule the weeks mean nothing; they are stored as one value.
        week: scheduled ? int(lesson.week, `${where}.week`, minWeek, 104) : minWeek,
        stage: int(lesson.stage, `${where}.stage`, 0, stages.length - 1),
      };
      // Lessons are in study order, so weeks and stages never go backwards.
      if (result.week < week) throw new Invalid(`${where}.week goes backwards`);
      if (result.stage < stageIndex) throw new Invalid(`${where}.stage goes backwards`);
      week = result.week;
      stageIndex = result.stage;
      return result;
    });
    return {
      title: str(plan.title, 'title', 120),
      summary: str(plan.summary, 'summary', 1000),
      subject,
      target_lang: subject === 'language' ? targetLang : '',
      scheduled,
      stages,
      lessons,
    };
  });
}

/** The parts of a sentence that the app reads with the right voice each. */
function validateParts(value: unknown, where: string, subject: Subject, optional: boolean): StepPart[] {
  const parts = list(value, `${where}.parts`, optional ? 0 : 1, 12).map((piece, j) => {
    const part = record(piece, `${where}.parts[${j}]`);
    if (typeof part.text !== 'string') throw new Invalid(`${where}.parts[${j}].text is not text`);
    if (typeof part.target !== 'boolean') {
      throw new Invalid(`${where}.parts[${j}].target is not true or false`);
    }
    // Not trimmed: the spaces between pieces belong to the sentence.
    // Only a language course has text in a language being learned.
    return { text: part.text.normalize('NFC'), target: part.target && subject === 'language' };
  });
  const whole = parts.map((part) => part.text).join('').trim();
  if (whole === '' && !optional) throw new Invalid(`${where} is empty`);
  if (whole.length > LIMITS.stepText) {
    throw new Invalid(`${where} is longer than ${LIMITS.stepText} characters; say it in one short sentence`);
  }
  return whole === '' ? [] : parts.filter((part) => part.text !== '');
}

/**
 * A lesson as written since 2026-12-11 (see LessonContent).
 * @param taken terms the course's deck already has; repeating one is an error.
 */
export function validateLessonContent(
  value: unknown,
  subject: Subject,
  taken: readonly string[] = [],
): Validated<LessonContent> {
  return run(() => {
    const content = record(value, 'lesson');
    const seen = new Set(taken.map((term) => term.normalize('NFC').trim().toLowerCase()));
    const items = list(content.items, 'items', 1, LIMITS.itemsPerLesson).map((entry, i) => {
      const where = `items[${i}]`;
      const item = record(entry, where);
      const term = str(item.term, `${where}.term`, LIMITS.term);
      if (seen.has(term.toLowerCase())) throw new Invalid(`${where}.term "${term}" is a duplicate`);
      seen.add(term.toLowerCase());
      return {
        kind: oneOf(item.kind, `${where}.kind`, ITEM_KINDS[subject]),
        term,
        meaning: str(item.meaning, `${where}.meaning`, 400),
        notes: str(item.notes, `${where}.notes`, 600, true),
      };
    });
    const lang = str(content.lang, 'lang', 8).toLowerCase();
    if (!/^[a-z]{2,3}$/.test(lang)) throw new Invalid('lang is not a language code');
    // One flat list, each exercise marked with its part (see lessonContentSchema).
    const kinds = ACTIVE_KINDS[subject];
    const most = items.length * LIMITS.unitExercises + LIMITS.reviewExercises + LIMITS.testExercises;
    const byPart: Record<ExercisePart, Question[]> = { unit: [], review: [], test: [] };
    // Too many exercises are not worth a second AI call (smaller models often
    // write a few more than asked): the surplus is dropped, the first ones
    // kept. Too few are still an error.
    list(content.exercises, 'exercises', 1, most * 2).forEach((entry, i) => {
      const where = `exercises[${i}]`;
      const part = oneOf(record(entry, where).part, `${where}.part`, EXERCISE_PARTS);
      byPart[part].push(validateQuestion(entry, where, items.length, subject, kinds));
    });
    // A sentence typed in full belongs in the test: surplus translations are
    // dropped from the unit exercises first, then from the review.
    let surplus = [...byPart.unit, ...byPart.review, ...byPart.test].filter((q) => q.kind === 'translate').length - MAX_TRANSLATIONS;
    for (const part of EXERCISE_PARTS) {
      byPart[part] = byPart[part].filter((q) => !(q.kind === 'translate' && surplus-- > 0));
    }
    const count = (part: ExercisePart, min: number, max: number) => {
      const n = byPart[part].length;
      if (n < min) throw new Invalid(`exercises: ${min} to ${max} with part "${part}" are needed, not ${n}`);
      return byPart[part].slice(0, max);
    };

    const taught = new Set<number>();
    const units = list(content.units, 'units', items.length, items.length).map((entry, i) => {
      const where = `units[${i}]`;
      const unit = record(entry, where);
      const item = int(unit.item, `${where}.item`, 0, items.length - 1);
      if (taught.has(item)) throw new Invalid(`${where}.item ${item} has a unit already; give every item exactly one`);
      taught.add(item);
      const style = oneOf(unit.style, `${where}.style`, UNIT_STYLES);
      const example = record(unit.example, `${where}.example`);
      // The unit's exercises: those with part "unit" about its item, in the order written.
      const exercises = byPart.unit.filter((exercise) => exercise.item === item).slice(0, LIMITS.unitExercises);
      if (exercises.length < 1) {
        throw new Invalid(
          `item ${item} needs 1 to ${LIMITS.unitExercises} exercises with part "unit", not ${exercises.length}`,
        );
      }
      return {
        item,
        style,
        // A word is its own headline.
        title: style === 'word' ? '' : str(unit.title, `${where}.title`, LIMITS.stepTitle),
        parts: validateParts(unit.parts, where, subject, style === 'word'),
        example: {
          text: str(example.text, `${where}.example.text`, LIMITS.stepExample),
          note: str(example.note, `${where}.example.note`, LIMITS.stepExample, true),
        },
        exercises,
      };
    });

    return {
      lang,
      items,
      units,
      review: count('review', 3, LIMITS.reviewExercises),
      test: count('test', 2, LIMITS.testExercises),
    };
  });
}

/**
 * For a lesson written anew: checks that it teaches exactly the items the
 * lesson already has (the same terms, in any order, none missing or added).
 * Those items are flashcards with a review history, so they must stay.
 * The terms come back spelled exactly as stored (the app finds a unit's
 * item by its exact term), whatever case or Unicode form the AI wrote.
 */
export function keepsTerms(content: LessonContent, kept: readonly string[]): Validated<LessonContent> {
  const key = (term: string) => term.normalize('NFC').trim().toLowerCase();
  const wanted = new Set(kept.map(key));
  const written = content.items.map((item) => key(item.term));
  const missing = [...wanted].filter((term) => !written.includes(term));
  const added = written.filter((term) => !wanted.has(term));
  if (missing.length > 0) return { ok: false, error: `items must include the kept terms; missing: ${missing.join(', ')}` };
  if (added.length > 0) return { ok: false, error: `items may only be the kept terms; new: ${added.join(', ')}` };
  const stored = new Map(kept.map((term) => [key(term), term]));
  return {
    ok: true,
    value: { ...content, items: content.items.map((item) => ({ ...item, term: stored.get(key(item.term)) ?? item.term })) },
  };
}

/**
 * The part of a validated lesson kept in lessons.explanation. Items get
 * their ids only when they are saved, so exercises name their item by the term.
 */
export function lessonRunOf(content: LessonContent): LessonRun {
  const byTerm = ({ item, ...question }: Question): LessonDrill => ({ ...question, term: content.items[item].term });
  return {
    version: 3,
    lang: content.lang,
    units: content.units.map(({ item, exercises, ...unit }) => ({
      ...unit,
      term: content.items[item].term,
      exercises: exercises.map(byTerm),
    })),
    review: content.review.map(byTerm),
    test: content.test.map(byTerm),
  };
}

/** A word as compared when a sentence is built from tiles: no punctuation, lower case. */
export function wordKey(word: string): string {
  return word.normalize('NFC').replace(/[.,!?;:"'。、！？]/g, '').toLowerCase();
}

/** A gap in a cloze sentence: three or more underscores. */
const GAP = /_{3,}/g;

/** Options to pick from: `min` to `max`, none twice, the answer among them. */
function pickOptions(value: unknown, where: string, min: number, max: number, answer: string): string[] {
  const options = strings(value, where, min, max, 300);
  if (new Set(options).size !== options.length) throw new Invalid(`${where} repeats an option`);
  if (!options.includes(answer)) throw new Invalid(`${where.replace(/options$/, 'answer')} is not one of its options`);
  return options;
}

/**
 * One question of practice or of a lesson's drills.
 * @param itemCount number of items the question may point at (0 … itemCount-1)
 * @param kinds the kinds allowed here
 */
function validateQuestion(
  entry: unknown,
  where: string,
  itemCount: number,
  subject: Subject,
  kinds: readonly QuestionKind[],
): Question {
  const question = record(entry, where);
  const kind = oneOf<QuestionKind>(question.kind, `${where}.kind`, kinds);
  const answer = str(question.answer, `${where}.answer`, kind === 'typed' ? LIMITS.term : 300);
  let prompt = str(question.prompt, `${where}.prompt`, 600);
  let options: string[] = [];
  if (kind === 'build') {
    if (subject !== 'language') {
      throw new Invalid(`${where}.kind "build" is only for language courses`);
    }
    const words = answer.split(/\s+/).map(wordKey);
    if (words.length < 2 || words.length > 10) {
      throw new Invalid(`${where}.answer must be a sentence of 2 to 10 words`);
    }
    const extra = strings(question.options, `${where}.options`, 0, 5, 40);
    if (extra.some((word) => /\s/.test(word))) {
      throw new Invalid(`${where}.options must be single words`);
    }
    // A wrong word that is also in the sentence would make two orders right.
    options = [...new Set(extra)].filter((word) => !words.includes(wordKey(word)));
  }
  if (kind === 'choice') {
    options = pickOptions(question.options, `${where}.options`, 3, 4, answer);
  }
  if (kind === 'cloze') {
    const gaps = prompt.match(GAP) ?? [];
    if (gaps.length !== 1) {
      throw new Invalid(`${where}.prompt must have exactly one gap written ___ (it has ${gaps.length})`);
    }
    if (answer.length > 60 || /_{3,}/.test(answer)) {
      throw new Invalid(`${where}.answer must be the short text of the gap`);
    }
    // One way of writing the gap, so the app can find it.
    prompt = prompt.replace(GAP, '___');
    options = pickOptions(question.options, `${where}.options`, 2, 4, answer);
  }
  let alternatives: string[] = [];
  if (kind === 'gap') {
    const gaps = prompt.match(GAP) ?? [];
    if (gaps.length !== 1) {
      throw new Invalid(`${where}.prompt must have exactly one gap written ___ (it has ${gaps.length})`);
    }
    if (answer.length > 60 || /_{3,}/.test(answer)) {
      throw new Invalid(`${where}.answer must be the short text of the gap`);
    }
    prompt = prompt.replace(GAP, '___');
    alternatives = otherAnswers(question.alternatives, `${where}.alternatives`, 3, 60, answer);
  }
  if (kind === 'translate') {
    if (subject !== 'language') {
      throw new Invalid(`${where}.kind "translate" is only for language courses`);
    }
    const words = answer.split(/\s+/).length;
    if (words > 15) throw new Invalid(`${where}.answer must be one short sentence (at most 15 words)`);
    alternatives = otherAnswers(question.alternatives, `${where}.alternatives`, 4, 300, answer);
  }
  if (kind === 'typed') {
    alternatives = otherAnswers(question.alternatives, `${where}.alternatives`, 3, LIMITS.term, answer);
  }
  if (kind === 'build') {
    alternatives = otherAnswers(question.alternatives, `${where}.alternatives`, 3, 300, answer);
  }
  return {
    item: int(question.item, `${where}.item`, 0, itemCount - 1),
    kind,
    prompt,
    options,
    answer,
    alternatives,
    translation: str(question.translation ?? '', `${where}.translation`, 600, true),
    explanation: str(question.explanation, `${where}.explanation`, 600, true),
  };
}

/** Other right answers of a typed question: none twice, not the answer itself. Missing means none. */
function otherAnswers(value: unknown, where: string, max: number, maxLength: number, answer: string): string[] {
  if (value === undefined) return [];
  const answers = strings(value, where, 0, max, maxLength);
  return [...new Set(answers)].filter((other) => other !== answer);
}

/** @param itemCount number of items the questions may point at (0 … itemCount-1). */
export function validatePractice(
  value: unknown,
  itemCount: number,
  subject: Subject = 'language',
): Validated<Practice> {
  return run(() => {
    const practice = record(value, 'practice');
    const questions = list(practice.questions, 'questions', 1, LIMITS.questions).map((entry, i) =>
      validateQuestion(entry, `questions[${i}]`, itemCount, subject, ACTIVE_KINDS[subject]),
    );
    oneTranslation(questions, 'questions');
    return { questions };
  });
}

/**
 * Typing a whole sentence takes long on a phone: at most this many
 * "translate" questions per lesson or practice round; sentences are built
 * from tiles instead.
 */
export const MAX_TRANSLATIONS = 1;

function oneTranslation(questions: readonly Question[], where: string) {
  const n = questions.filter((q) => q.kind === 'translate').length;
  if (n > MAX_TRANSLATIONS) {
    throw new Invalid(`${where}: at most ${MAX_TRANSLATIONS} of kind "translate", not ${n}; use "build" instead`);
  }
}

/** @param itemCount number of items the turns may point at (0 … itemCount-1). */
export function validateConversation(value: unknown, itemCount: number): Validated<Conversation> {
  return run(() => conversationValue(value, itemCount));
}

function conversationValue(value: unknown, itemCount: number): Conversation {
  const conversation = record(value, 'conversation');
  const turns = list(conversation.turns, 'conversation.turns', 3, LIMITS.turns).map((entry, i) => {
    const where = `conversation.turns[${i}]`;
    const turn = record(entry, where);
    const answers = strings(turn.answers, `${where}.answers`, 1, 6, 150);
    if (new Set(answers).size !== answers.length) throw new Invalid(`${where}.answers repeats an answer`);
    return {
      item: int(turn.item, `${where}.item`, 0, itemCount - 1),
      partner: str(turn.partner, `${where}.partner`, 200),
      partner_translation: str(turn.partner_translation, `${where}.partner_translation`, 300),
      answers,
      hint: str(turn.hint, `${where}.hint`, 200),
    };
  });
  return {
    scenario: str(conversation.scenario, 'conversation.scenario', 300),
    partner: str(conversation.partner, 'conversation.partner', 60),
    turns,
  };
}

export function validateTutorReply(value: unknown): Validated<TutorReply> {
  return run(() => {
    const reply = record(value, 'reply');
    return {
      reply: str(reply.reply, 'reply', 8000),
      plan_change: str(reply.plan_change, 'plan_change', 1500, true),
    };
  });
}

export function validateMaterialReading(value: unknown): Validated<MaterialReading> {
  return run(() => {
    const reading = record(value, 'reading');
    if (typeof reading.readable !== 'boolean') throw new Invalid('readable is not true or false');
    const body = str(reading.text, 'text', LIMITS.reading, true);
    // "Readable" with nothing read is not usable either.
    const readable = reading.readable && body !== '';
    return {
      readable,
      title: str(reading.title, 'title', 120, !readable) || 'Unreadable file',
      role: oneOf(reading.role, 'role', SOURCE_ROLES),
      text: readable ? body : '',
    };
  });
}

/** @param mode a hint is never graded: its verdict is 'open' and its score 0. */
export function validateHomeworkCheck(value: unknown, mode: HomeworkMode): Validated<HomeworkCheck> {
  return run(() => {
    const check = record(value, 'check');
    let verdict = oneOf(check.verdict, 'verdict', HOMEWORK_VERDICTS);
    let score = int(check.score, 'score', 0, 100);
    if (verdict === 'unreadable') {
      score = 0;
    } else if (mode === 'hint') {
      verdict = 'open';
      score = 0;
    } else if (verdict === 'open') {
      throw new Invalid('verdict "open" is only for hints; grade the solution');
    }
    const steps = list(check.steps, 'steps', 0, 40).map((entry, i) => {
      const step = record(entry, `steps[${i}]`);
      if (typeof step.ok !== 'boolean') throw new Invalid(`steps[${i}].ok is not true or false`);
      return {
        text: str(step.text, `steps[${i}].text`, 2000),
        ok: step.ok,
        comment: str(step.comment, `steps[${i}].comment`, 2000, true),
      };
    });
    return {
      task: str(check.task, 'task', 20_000, verdict === 'unreadable'),
      transcription: str(check.transcription, 'transcription', 40_000, true),
      verdict,
      score,
      summary: str(check.summary, 'summary', 3000),
      steps,
      hint: str(check.hint, 'hint', 3000, true),
    };
  });
}

/** The languages the app can be shown in; AI text is written in the chosen one. */
export const APP_LANGUAGES = ['en', 'de', 'es', 'ko'] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

// --- Word translations (tap a word in a lesson) ------------------------------

/** Hangul syllables and letters. */
const HANGUL_CHARS = '\\uAC00-\\uD7A3\\u1100-\\u11FF\\u3130-\\u318F';
const HAS_HANGUL = new RegExp(`[${HANGUL_CHARS}]`);
/** A stretch of Korean: Hangul, and the spaces, digits and punctuation between Hangul. */
const KOREAN_STRETCH = new RegExp(`[${HANGUL_CHARS}](?:[${HANGUL_CHARS}\\s\\d.,!?'"()~-]*[${HANGUL_CHARS}.!?])?`, 'g');

/** Most sentences in one request, and longest sentence, in characters. */
export const GLOSS_LIMITS = { sentences: 40, sentence: 300 } as const;

/**
 * The Korean sentences in a text (NFC, trimmed). A sentence is a stretch of
 * Korean, so the German translation in brackets after it is left out.
 * Sentences too long to be asked about are left out too.
 */
export function glossSentences(text: string): string[] {
  const found = [...text.normalize('NFC').matchAll(KOREAN_STRETCH)].map((m) => m[0].trim());
  return [...new Set(found)].filter((s) => s !== '' && s.length <= GLOSS_LIMITS.sentence);
}

/**
 * A word as it is looked up: without the punctuation, brackets and gaps
 * around it ("(학생이에요." → "학생이에요"); '' when it has no Hangul.
 */
export function glossWord(token: string): string {
  const word = token
    .normalize('NFC')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .replace(/_+/g, '');
  return HAS_HANGUL.test(word) ? word : '';
}

/** The words of a sentence that can be tapped: the ones with Hangul, each once, in order. */
export function glossWords(sentence: string): string[] {
  const words = sentence.split(/\s+/).map(glossWord).filter((w) => w !== '');
  return [...new Set(words)];
}

/** A sentence's words with their translation in this sentence. */
export type SentenceGloss = { sentence: string; words: { word: string; gloss: string }[] };

export const GLOSS_SCHEMA = object({
  sentences: {
    type: 'array',
    items: object({ words: { type: 'array', items: object({ word: text, gloss: text }) } }),
  },
});

/**
 * Checks the model's translations against what was asked: one entry per
 * sentence, in order, and in each exactly the words that were sent, in
 * their order, each with a short translation. A sentence that does not
 * match is left out (and asked again on a later tap); the answer fails only
 * when no sentence matches.
 */
export function validateGlosses(value: unknown, asked: readonly string[]): Validated<SentenceGloss[]> {
  return run(() => {
    const sentences = list(record(value, 'answer').sentences, 'sentences', asked.length, asked.length);
    const accepted: SentenceGloss[] = [];
    const problems: string[] = [];
    sentences.forEach((entry, i) => {
      const checked = run(() => glossOf(entry, asked[i], `sentences[${i}]`));
      if (checked.ok) accepted.push(checked.value);
      else problems.push(checked.error);
    });
    if (accepted.length === 0) throw new Invalid(problems.join('; '));
    return accepted;
  });
}

function glossOf(entry: unknown, sentence: string, where: string): SentenceGloss {
  const wanted = glossWords(sentence);
  const words = list(record(entry, where).words, `${where}.words`, wanted.length, wanted.length);
  return {
    sentence,
    words: words.map((w, j) => {
      const pair = record(w, `${where}.words[${j}]`);
      const word = str(pair.word, `${where}.words[${j}].word`, 100);
      if (word !== wanted[j]) throw new Invalid(`${where}.words[${j}] should be "${wanted[j]}", not "${word}"`);
      return { word, gloss: str(pair.gloss, `${where}.words[${j}].gloss`, 80) };
    }),
  };
}

/**
 * A text cut into pieces for showing it with tappable words: every word of
 * a Korean sentence knows its sentence and its lookup form; everything
 * else (spaces, the learner's language, gaps) is plain text. Joined, the
 * pieces give the text back unchanged.
 */
export function tapPieces(text: string): { text: string; sentence?: string; word?: string }[] {
  const pieces: { text: string; sentence?: string; word?: string }[] = [];
  const plain = (value: string) => {
    if (value === '') return;
    const last = pieces[pieces.length - 1];
    if (last && last.word === undefined) last.text += value;
    else pieces.push({ text: value });
  };
  let from = 0;
  for (const match of text.matchAll(KOREAN_STRETCH)) {
    plain(text.slice(from, match.index));
    const sentence = match[0].normalize('NFC').trim();
    // A sentence too long to be asked about has no tappable words.
    const tappable = sentence.length <= GLOSS_LIMITS.sentence;
    for (const token of match[0].split(/(\s+)/)) {
      const word = !tappable || /\s/.test(token) ? '' : glossWord(token);
      if (word === '') plain(token);
      else pieces.push({ text: token, sentence, word });
    }
    from = match.index + match[0].length;
  }
  plain(text.slice(from));
  return pieces;
}

// --- Checking an answer the app could not match -------------------------------

/** Longest answer and model answer sent for checking, and most model answers. */
export const ANSWER_CHECK_LIMITS = { text: 300, answers: 6 } as const;

export type AnswerCheck = { correct: boolean; feedback: string };

export const ANSWER_CHECK_SCHEMA = object({ correct: { type: 'boolean' }, feedback: text });

export function validateAnswerCheck(value: unknown): Validated<AnswerCheck> {
  return run(() => {
    const check = record(value, 'check');
    if (typeof check.correct !== 'boolean') throw new Invalid('correct is not true or false');
    return { correct: check.correct, feedback: str(check.feedback, 'feedback', 300, true) };
  });
}

// --- Suggestions for the Focus tab (roadmap, activities) -----------------------

/** Most milestones of a project's roadmap (as MAX_MILESTONES in src/lib/roadmap.ts). */
export const SUGGEST_MAX_MILESTONES = 7;
/** Longest title of a milestone or activity (as the database's check). */
export const SUGGEST_TITLE_MAX = 200;
/** The estimates an activity can have, in minutes (the chips of the edit screen). */
export const SUGGEST_ESTIMATES = [15, 30, 60, 120, 240, 480] as const;

export type SuggestedMilestones = { milestones: string[] };
export type SuggestedActivities = { activities: { title: string; estimate_minutes: number | null }[] };

export const SUGGEST_ROADMAP_SCHEMA = object({ milestones: textList });
export const SUGGEST_ACTIVITIES_SCHEMA = object({
  activities: { type: 'array', items: object({ title: text, estimate_minutes: { type: 'integer' } }) },
});

/**
 * @param room how many milestones the roadmap still has room for (1 or
 *   more); a longer list is cut, as the learner can add more themselves.
 */
export function validateSuggestedMilestones(value: unknown, room: number): Validated<SuggestedMilestones> {
  return run(() => {
    const answer = record(value, 'answer');
    const titles = strings(answer.milestones, 'milestones', 1, SUGGEST_MAX_MILESTONES + 3, SUGGEST_TITLE_MAX);
    return { milestones: titles.slice(0, Math.max(1, room)) };
  });
}

export function validateSuggestedActivities(value: unknown): Validated<SuggestedActivities> {
  return run(() => {
    const answer = record(value, 'answer');
    const activities = list(answer.activities, 'activities', 2, 4).map((entry, i) => {
      const activity = record(entry, `activities[${i}]`);
      return {
        title: str(activity.title, `activities[${i}].title`, SUGGEST_TITLE_MAX),
        estimate_minutes: nearestEstimate(activity.estimate_minutes),
      };
    });
    return { activities };
  });
}

/** The estimate chip closest to a number of minutes; null for none (0, missing). */
export function nearestEstimate(minutes: unknown): number | null {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) return null;
  let best: number = SUGGEST_ESTIMATES[0];
  for (const chip of SUGGEST_ESTIMATES) {
    if (Math.abs(chip - minutes) < Math.abs(best - minutes)) best = chip;
  }
  return best;
}

// --- The areas of a course (its spider chart) ----------------------------------

/** How many areas a course has, and their longest name (as save_course_skills and the table's check). */
export const SKILL_LIMITS = { min: 3, max: 8, name: 40 } as const;
/** Most items sorted into areas by one call. */
export const SORT_BATCH = 100;

export type SuggestedSkills = { skills: string[] };
/** One entry per item sorted: indexes from 0 into the items and areas that were sent. */
export type SortedSkills = { places: { item: number; skill: number }[] };

export const SUGGEST_SKILLS_SCHEMA = object({ skills: textList });
export const SORT_SKILLS_SCHEMA = object({
  places: { type: 'array', items: object({ item: { type: 'integer' }, skill: { type: 'integer' } }) },
});

/**
 * @param existing areas the course has already: left out of the answer.
 */
export function validateSuggestedSkills(value: unknown, existing: readonly string[]): Validated<SuggestedSkills> {
  return run(() => {
    const names = strings(record(value, 'answer').skills, 'skills', 1, 12, SKILL_LIMITS.name);
    const seen = new Set(existing.map((name) => name.toLowerCase()));
    const fresh = names.filter((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (existing.length + fresh.length < SKILL_LIMITS.min) throw new Invalid('too few different skills');
    return { skills: fresh.slice(0, Math.max(0, SKILL_LIMITS.max - existing.length)) };
  });
}

/**
 * Numbers are 1-based in the prompt and the answer. An item named twice
 * keeps its first area; a few items left out are fine (they are asked
 * about again later), more than a fifth are not.
 */
export function validateSortedSkills(value: unknown, items: number, skills: number): Validated<SortedSkills> {
  return run(() => {
    const places = new Map<number, number>();
    list(record(value, 'answer').places, 'places', 1, items * 2).forEach((entry, i) => {
      const place = record(entry, `places[${i}]`);
      const item = int(place.item, `places[${i}].item`, 1, items) - 1;
      const skill = int(place.skill, `places[${i}].skill`, 1, skills) - 1;
      if (!places.has(item)) places.set(item, skill);
    });
    if (places.size < items * 0.8) throw new Invalid(`only ${places.size} of ${items} items have a skill`);
    return { places: [...places].map(([item, skill]) => ({ item, skill })) };
  });
}
