/**
 * Edge Function "ai": the only place the app's AI calls happen.
 *
 * The app sends {task, ...} with the logged-in user's token. Each task loads
 * what it needs from the database as that user (Row Level Security applies),
 * asks the model through the provider layer, validates the answer and stores
 * it. The app then reads the result from the database as usual.
 *
 * Tasks:
 *   plan_course        once per course, and again when the learner changes it
 *   prepare_lesson     once per lesson: explanation and items
 *   preload_lesson     the same in advance, kept as a draft until the lesson starts
 *   regenerate_lesson  a started lesson written anew around the same items
 *   generate_practice  on demand: a quiz for the learner's level
 *   prepare_conversation  on demand: a short dialogue to answer by speaking
 *   chat               one message to the tutor
 *   read_material      reads the next unread part of an uploaded file (photo,
 *                      scan, a few PDF pages) into text; called until all
 *                      parts are read
 *   check_homework     a handwritten solution is read and checked, or a hint
 *                      is given
 *   check_answer       on demand: is an unmatched answer right? (not stored)
 *   gloss_sentences    word translations of a session's sentences
 *   suggest_roadmap    on demand: milestones for a project's goal, sent back
 *                      as a draft the learner edits (stored by the app)
 *   suggest_activities on demand: 2 to 4 activities outside the app for a
 *                      course's stage or a project's milestone (a draft too)
 *   suggest_skills     on demand: areas for a course's spider chart (a draft,
 *                      stored by the app)
 *   sort_skills        sorts the course's unsorted items into its areas
 *   list_models        no AI call: the models the learner may choose for the
 *                      light tasks, with prices and their own usage
 *
 * Rules kept here (CLAUDE.md): the provider key stays on the server, output
 * is validated before it is stored, every call writes one ai_usage row, and
 * prompts or answers are never logged.
 */
import { withSupabase, type SupabaseContext } from '@supabase/server';

import {
  ANSWER_CHECK_LIMITS,
  ANSWER_CHECK_SCHEMA,
  APP_LANGUAGES,
  CONVERSATION_SCHEMA,
  COURSE_PLAN_SCHEMA,
  GLOSS_LIMITS,
  GLOSS_SCHEMA,
  glossSentences as sentencesIn,
  glossWords,
  HOMEWORK_CHECK_SCHEMA,
  lessonContentSchema,
  lessonRunOf,
  LIMITS,
  MATERIAL_READING_SCHEMA,
  practiceSchema,
  SECTION_CHOICE_SCHEMA,
  SUBJECTS,
  TUTOR_REPLY_SCHEMA,
  validateAnswerCheck,
  validateConversation,
  validateCoursePlan,
  validateGlosses,
  validateHomeworkCheck,
  validateLessonContent,
  keepsTerms,
  validateMaterialReading,
  validatePractice,
  validateTutorReply,
  type AnswerCheck,
  type AppLanguage,
  type HomeworkMode,
  type HomeworkResult,
  type StoredConversation,
  type Conversation,
  type LessonContent,
  type StoredPractice,
  type Subject,
  type SuggestedActivities,
  type SuggestedSkills,
  type SuggestedMilestones,
  type Validated,
  SKILL_LIMITS,
  SORT_BATCH,
  SORT_SKILLS_SCHEMA,
  SUGGEST_ACTIVITIES_SCHEMA,
  SUGGEST_SKILLS_SCHEMA,
  SUGGEST_MAX_MILESTONES,
  SUGGEST_ROADMAP_SCHEMA,
  validateSortedSkills,
  validateSuggestedActivities,
  validateSuggestedSkills,
  validateSuggestedMilestones,
} from '../_shared/course-schemas.ts';
import { cleanChoice, sectionPreview, splitSections } from '../_shared/material-sections.ts';
import {
  AiError,
  allowedModels,
  CHOOSABLE_TIERS,
  getProvider,
  shortReason,
  type ModelChoices,
  type AiAttachment,
  type AiMessage,
  type AiRequest,
} from './provider.ts';
import {
  ANSWER_CHECK_SYSTEM,
  answerCheckUser,
  CONVERSATION_SYSTEM,
  conversationUser,
  GLOSS_SYSTEM,
  glossUser,
  homeworkSystem,
  homeworkUser,
  inLanguage,
  lessonSystem,
  lessonUser,
  PLAN_SYSTEM,
  planUser,
  PRACTICE_SYSTEM,
  practiceUser,
  READ_SYSTEM,
  readUser,
  SELECT_SYSTEM,
  selectUser,
  SORT_SKILLS_SYSTEM,
  sortSkillsUser,
  SUGGEST_ACTIVITIES_SYSTEM,
  SUGGEST_SKILLS_SYSTEM,
  suggestSkillsUser,
  SUGGEST_ROADMAP_SYSTEM,
  suggestActivitiesUser,
  suggestRoadmapUser,
  tutorSystem,
  type LessonOutline,
} from './prompts.ts';


type Context = SupabaseContext;
type Body = Record<string, unknown>;

/** Per user and 24 hours. The server's key is shared, so one account cannot spend without limit. */
const DAILY_CALLS = Number(Deno.env.get('AI_DAILY_CALLS') ?? 150);
const DAILY_PLANS = Number(Deno.env.get('AI_DAILY_PLANS') ?? 10);
const CHAT_HISTORY = 20;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

/** The language the learner chose for the app, sent with every request; null from older app versions. */
function langOf(body: Body): AppLanguage | null {
  return APP_LANGUAGES.find((code) => code === body.lang) ?? null;
}

/**
 * The language a course's texts are written in. It is fixed the first time
 * (from the app language of that request), so switching the app language
 * later does not give one course texts in two languages.
 */
async function courseLang(ctx: Context, course: CourseRow, body: Body): Promise<AppLanguage | null> {
  const stored = APP_LANGUAGES.find((code) => code === course.content_lang);
  if (stored) return stored;
  const lang = langOf(body);
  if (lang) {
    const saved = await ctx.supabase.from('courses').update({ content_lang: lang }).eq('id', course.id);
    if (saved.error) throw new AiError(`Database error (course language): ${saved.error.message}`, 500);
    course.content_lang = lang;
  }
  return lang;
}

function uuid(value: unknown, name: string): string {
  if (typeof value !== 'string' || !/^[0-9a-f-]{36}$/i.test(value)) {
    throw new AiError(`${name} is missing`, 400);
  }
  return value;
}

/** Unwraps a database result; a missing row or an error becomes an AiError. */
function must<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error) throw new AiError(`Database error (${what}): ${result.error.message}`, 500);
  if (result.data === null) throw new AiError(`${what} not found`, 404);
  return result.data;
}

function userId(ctx: Context): string {
  const id = ctx.userClaims?.id;
  if (!id) throw new AiError('Not logged in', 401);
  return id;
}

async function usageSince(ctx: Context, task?: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  let query = ctx.supabaseAdmin
    .from('ai_usage')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId(ctx))
    .gte('created_at', since);
  if (task) query = query.eq('task', task);
  const { count, error } = await query;
  if (error) throw new AiError(`Database error (usage): ${error.message}`, 500);
  return count ?? 0;
}

async function logUsage(
  ctx: Context,
  row: {
    task: string;
    model: string;
    input_tokens: number;
    output_tokens: number;
    cost_estimate: number | null;
    ok: boolean;
    /** Why it failed (ai_usage.error); null when it worked. */
    error: string | null;
  },
): Promise<void> {
  const { error } = await ctx.supabaseAdmin
    .from('ai_usage')
    .insert({ ...row, user_id: userId(ctx) });
  // A failed log must not lose the learner's result, but it must be visible.
  if (error) console.error(`ai_usage insert failed for task ${row.task}: ${error.message}`);
}

/**
 * One AI task: call the model, validate, log. An answer that fails validation
 * is sent back once with the reason; a second failure is an error and nothing
 * is stored.
 */
async function runAi<T>(
  ctx: Context,
  task: string,
  request: AiRequest,
  validate: (value: unknown) => Validated<T>,
): Promise<{ value: T; model: string }> {
  // A request with files keeps the standard model: a chosen one may not read images or PDFs.
  const provider = getProvider(request.attachments?.length ? {} : await modelChoices(ctx));
  let messages = request.messages;
  let problem = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    let result;
    try {
      result = await provider.complete({ ...request, messages });
    } catch (error) {
      const used = error instanceof AiError ? error.usage : undefined;
      await logUsage(ctx, {
        task,
        model: provider.modelFor(request.tier),
        input_tokens: used?.inputTokens ?? 0,
        output_tokens: used?.outputTokens ?? 0,
        cost_estimate: used?.costEstimate ?? null,
        ok: false,
        error: shortReason(error instanceof AiError ? (error.detail ?? error.message) : String(error)),
      });
      throw error;
    }
    const checked = validate(result.json);
    await logUsage(ctx, {
      task,
      model: result.model,
      input_tokens: result.inputTokens,
      output_tokens: result.outputTokens,
      cost_estimate: result.costEstimate,
      ok: checked.ok,
      error: checked.ok ? null : shortReason(`invalid: ${checked.error}`),
    });
    if (checked.ok) return { value: checked.value, model: result.model };
    problem = checked.error;
    messages = [
      ...request.messages,
      { role: 'assistant', content: JSON.stringify(result.json) },
      {
        role: 'user',
        content: `That answer could not be used: ${problem}. Write the complete answer again with this corrected.`,
      },
    ];
  }
  throw new AiError(`The AI answer was not usable (${problem}). Try again.`, 502);
}

/**
 * The learner's own models per tier, each only while it is still on the
 * allowed list; a tier without a choice uses the server's standard.
 */
async function modelChoices(ctx: Context): Promise<ModelChoices> {
  const { data } = await ctx.supabase
    .from('profiles')
    .select('ai_light_model, ai_plan_model')
    .eq('user_id', userId(ctx))
    .maybeSingle();
  const row = data as { ai_light_model: string | null; ai_plan_model: string | null } | null;
  const choices: ModelChoices = {};
  const light = row?.ai_light_model;
  const plan = row?.ai_plan_model;
  if (light && allowedModels('light').includes(light)) choices.light = light;
  if (plan && allowedModels('plan').includes(plan)) choices.plan = plan;
  return choices;
}

type LessonRow = {
  id: string;
  course_id: string;
  position: number;
  week: number;
  stage: number;
  title: string;
  summary: string;
  objectives: string[];
  prepared_at: string | null;
  /** When a lesson was written in advance (see preloadLesson); null = no draft. */
  draft_at: string | null;
  completed_at: string | null;
  material_refs: MaterialRef[] | null;
  material_at: string | null;
};

/** A section of a source's text: see ../_shared/material-sections.ts. */
type MaterialRef = { source: string; index: number };

const LESSON_COLUMNS =
  'id, course_id, position, week, stage, title, summary, objectives, prepared_at, draft_at, completed_at, material_refs, material_at';

async function loadOutline(ctx: Context, courseId: string): Promise<LessonRow[]> {
  return must(
    await ctx.supabase
      .from('lessons')
      .select(LESSON_COLUMNS)
      .eq('course_id', courseId)
      .order('position'),
    'lessons',
  ) as LessonRow[];
}

function outlineOf(lessons: LessonRow[]): LessonOutline[] {
  return lessons.map((l) => ({
    position: l.position,
    week: l.week,
    stage: l.stage,
    title: l.title,
    summary: l.summary,
    started: l.prepared_at !== null,
    completed: l.completed_at !== null,
  }));
}

type CourseRow = {
  id: string;
  kind: string;
  goal: string;
  level: string | null;
  weeks: number | null;
  minutes_per_day: number;
  source_id: string | null;
  deck_id: string | null;
  title: string | null;
  summary: string | null;
  roadmap: { title: string }[] | null;
  scheduled: boolean;
  planned_at: string | null;
  content_lang: string | null;
};

async function loadCourse(ctx: Context, courseId: string): Promise<CourseRow> {
  return must(
    await ctx.supabase
      .from('courses')
      .select('id, kind, goal, level, weeks, minutes_per_day, source_id, deck_id, title, summary, roadmap, scheduled, planned_at, content_lang')
      .eq('id', courseId)
      .maybeSingle(),
    'Course',
  ) as CourseRow;
}

type ReadSource = { id: string; title: string; role: string | null; text: string; read_at: string | null };

/**
 * Everything the learner gave the course as material, as texts: the text
 * pasted when the course was made, and every added file or text that has
 * been read to the end (half a chapter would look complete).
 */
async function readSources(ctx: Context, course: CourseRow): Promise<ReadSource[]> {
  const sources: ReadSource[] = [];
  if (course.source_id) {
    const pasted = must(
      await ctx.supabase.from('sources').select('id, text').eq('id', course.source_id).maybeSingle(),
      'Course material',
    ) as { id: string; text: string | null };
    if (pasted.text) {
      sources.push({ id: pasted.id, title: 'Pasted with the course', role: null, text: pasted.text, read_at: null });
    }
  }
  const files = must(
    await ctx.supabase
      .from('sources')
      .select('id, title, role, text, read_at')
      .eq('course_id', course.id)
      .not('read_at', 'is', null)
      .not('text', 'is', null)
      .order('created_at'),
    'Course files',
  ) as ReadSource[];
  return [...sources, ...files];
}

/** The whole material as one text, for the plan. Null when there is none. */
async function courseMaterial(ctx: Context, course: CourseRow): Promise<string | null> {
  const sources = await readSources(ctx, course);
  if (sources.length === 0) return null;
  const material = sources
    .map((file) => `# ${file.title}${file.role ? ` (${file.role})` : ''}\n\n${file.text}`)
    .join('\n\n---\n\n');
  // Never cut material silently: a plan from half a syllabus would look complete.
  if (material.length > LIMITS.courseMaterial) {
    throw new AiError(
      `The course material is ${material.length} characters long; at most ${LIMITS.courseMaterial} fit. Remove a file from the course.`,
      400,
    );
  }
  return material;
}

/**
 * The material one lesson of a study course is written from: only the
 * sections that belong to it. A small AI call chooses them from a list of
 * all sections (heading and first words of each); the choice is stored on
 * the lesson, so its practice uses the same sections without asking again.
 * The choice is made anew when material was read after it.
 */
async function lessonMaterial(
  ctx: Context,
  course: CourseRow,
  lesson: LessonRow,
  lang: AppLanguage | null,
): Promise<string | null> {
  if (course.kind !== 'study') return null;
  const sources = await readSources(ctx, course);
  if (sources.length === 0) return null;
  const all = sources.flatMap((source) =>
    splitSections(source.text).map((section, index) => ({ source, index, section })),
  );
  const render = (entries: typeof all) =>
    entries
      .map(({ source, section }) => `# ${source.title}: ${section.heading}\n\n${section.text}`)
      .join('\n\n---\n\n');

  // A small course fits whole; choosing would only risk leaving something out.
  const total = all.reduce((sum, entry) => sum + entry.section.text.length, 0);
  if (total <= LIMITS.lessonMaterial) return render(all);

  const latest = sources.reduce((max, s) => Math.max(max, s.read_at ? Date.parse(s.read_at) : 0), 0);
  let refs = lesson.material_refs;
  if (!refs || !lesson.material_at || Date.parse(lesson.material_at) < latest) {
    const outline = outlineOf(await loadOutline(ctx, course.id));
    const { value: chosen } = await runAi(
      ctx,
      'select_material',
      {
        tier: 'light',
        system: SELECT_SYSTEM,
        messages: [
          {
            role: 'user',
            content: selectUser({
              courseTitle: course.title ?? '',
              outline,
              lesson,
              sections: all.map(
                ({ source, section }) =>
                  `[${source.title}${source.role ? `, ${source.role}` : ''}] ${section.heading}: ${sectionPreview(section)}`,
              ),
            }),
          },
        ],
        schema: SECTION_CHOICE_SCHEMA,
        maxTokens: 2000,
      },
      (value) => ({ ok: true, value: cleanChoice(value, all.length, LIMITS.lessonSections) }),
    );
    refs = chosen.map((n) => ({ source: all[n].source.id, index: all[n].index }));
    const saved = await ctx.supabase
      .from('lessons')
      .update({ material_refs: refs, material_at: new Date().toISOString() })
      .eq('id', lesson.id);
    if (saved.error) throw new AiError(`Database error (material): ${saved.error.message}`, 500);
  }

  const picked = refs
    .map((ref) => all.find((entry) => entry.source.id === ref.source && entry.index === ref.index))
    .filter((entry) => entry !== undefined);
  return picked.length > 0 ? render(picked) : null;
}

async function planCourse(ctx: Context, body: Body): Promise<void> {
  const course = await loadCourse(ctx, uuid(body.courseId, 'courseId'));
  if ((await usageSince(ctx, 'plan_course')) >= DAILY_PLANS) {
    throw new AiError('The daily limit for course plans is reached. Try again tomorrow.', 429);
  }
  const material = await courseMaterial(ctx, course);
  const lang = await courseLang(ctx, course, body);

  const kept = course.planned_at
    ? outlineOf(await loadOutline(ctx, course.id)).filter((l) => l.started)
    : [];
  const request =
    typeof body.instructions === 'string' && body.instructions.trim() !== ''
      ? body.instructions.trim().slice(0, 2000)
      : 'Plan the rest of the course again for the goal, level and time as stated now.';
  const minWeek = kept.reduce((max, l) => Math.max(max, l.week), 1);

  const { value: plan, model } = await runAi(
    ctx,
    'plan_course',
    {
      tier: 'plan',
      system: inLanguage(PLAN_SYSTEM, lang),
      messages: [
        {
          role: 'user',
          content: planUser(
            {
              goal: course.goal,
              level: course.level,
              weeks: course.weeks,
              minutesPerDay: course.minutes_per_day,
              material,
            },
            course.planned_at
              ? {
                  kept,
                  stages: (course.roadmap ?? []).map((s) => s.title),
                  request,
                  scheduled: course.scheduled,
                }
              : undefined,
          ),
        },
      ],
      schema: COURSE_PLAN_SCHEMA,
      maxTokens: 24_000,
    },
    (value) => validateCoursePlan(value, minWeek),
  );

  const saved = await ctx.supabase.rpc('save_course_plan', {
    p_course_id: course.id,
    p_plan: plan,
    p_model: model,
  });
  if (saved.error) throw new AiError(`Database error (plan): ${saved.error.message}`, 500);
}

async function loadLesson(ctx: Context, lessonId: string) {
  const lesson = must(
    await ctx.supabase.from('lessons').select(LESSON_COLUMNS).eq('id', lessonId).maybeSingle(),
    'Lesson',
  ) as LessonRow;
  const course = await loadCourse(ctx, lesson.course_id);
  if (!course.deck_id) throw new AiError('The course has no plan yet', 409);
  const deck = must(
    await ctx.supabase.from('decks').select('subject, target_lang').eq('id', course.deck_id).maybeSingle(),
    'Deck',
  ) as { subject: string; target_lang: string | null };
  const subject: Subject = SUBJECTS.find((s) => s === deck.subject) ?? 'general';
  return { lesson, course, deckId: course.deck_id, subject, targetLang: deck.target_lang ?? '' };
}

type LoadedLesson = Awaited<ReturnType<typeof loadLesson>>;

/** A lesson's own item, as conversations and lessons written anew see it. */
type ItemText = { kind: string; term: string; meaning: string; notes: string | null };

/**
 * A lesson written in advance and kept on lessons.draft until the learner
 * starts it. Its items have no ids yet, so the conversation's turns name
 * their item by term.
 */
type LessonDraft = {
  /** Drafts of another version (older code) are ignored and written anew. */
  version: 1;
  content: LessonContent;
  conversation:
    | (Omit<Conversation, 'turns'> & { turns: (Omit<Conversation['turns'][number], 'item'> & { term: string })[] })
    | null;
};

const termKey = (term: string) => term.normalize('NFC').trim().toLowerCase();

/** The terms the course's deck already has (no new item may repeat one). */
async function deckTerms(ctx: Context, deckId: string): Promise<string[]> {
  const terms = must(
    await ctx.supabase.from('items').select('term').eq('deck_id', deckId).order('created_at').limit(1000),
    'items',
  ) as { term: string }[];
  return terms.map((t) => t.term);
}

/** Has AI write a lesson's content (items, units, exercises); validated, not stored. */
async function writeLessonContent(
  ctx: Context,
  task: string,
  { lesson, course, subject, targetLang }: LoadedLesson,
  existingTerms: string[],
  body: Body,
): Promise<LessonContent> {
  const outline = outlineOf(await loadOutline(ctx, course.id));
  const lang = await courseLang(ctx, course, body);
  const { value } = await runAi(
    ctx,
    task,
    {
      tier: 'light',
      system: inLanguage(lessonSystem(subject, targetLang), lang),
      messages: [
        {
          role: 'user',
          content: lessonUser({
            goal: course.goal,
            level: course.level,
            courseTitle: course.title ?? '',
            outline,
            lesson,
            existingTerms,
            // A study course is taught from the student's own material.
            material: await lessonMaterial(ctx, course, lesson, lang),
          }),
        },
      ],
      schema: lessonContentSchema(subject),
      // Units and all exercises: a long answer.
      maxTokens: 16_000,
    },
    (value) => validateLessonContent(value, subject, existingTerms),
  );
  return value;
}

/**
 * Has AI write a conversation (language courses) about the given items;
 * turns name their item by its position in `items`. Validated, not stored.
 */
/**
 * What the learner knows from before a lesson, for a conversation they can
 * answer: the items of earlier lessons and the words they added themselves
 * (no lesson). The lesson's own items are not included.
 */
async function knownBefore(ctx: Context, { lesson, course, deckId }: LoadedLesson): Promise<{ term: string; meaning: string }[]> {
  const earlier = must(
    await ctx.supabase.from('lessons').select('id').eq('course_id', course.id).lt('position', lesson.position),
    'lessons',
  ) as { id: string }[];
  const ids = earlier.map((l) => l.id);
  const rows = must(
    await ctx.supabase
      .from('items')
      .select('term, meaning, lesson_id')
      .eq('deck_id', deckId)
      .order('created_at')
      .limit(1000),
    'items',
  ) as { term: string; meaning: string; lesson_id: string | null }[];
  return rows
    .filter((row) => row.lesson_id === null || ids.includes(row.lesson_id))
    .map(({ term, meaning }) => ({ term, meaning }));
}

async function writeConversation(
  ctx: Context,
  task: string,
  loaded: LoadedLesson,
  items: ItemText[],
  body: Body,
): Promise<Conversation> {
  const { lesson, course, targetLang } = loaded;
  const known = await knownBefore(ctx, loaded);
  const { value } = await runAi(
    ctx,
    task,
    {
      tier: 'light',
      system: inLanguage(CONVERSATION_SYSTEM, await courseLang(ctx, course, body)),
      messages: [
        {
          role: 'user',
          content: conversationUser({ courseTitle: course.title ?? '', lesson, targetLang, items, known, level: course.level }),
        },
      ],
      schema: CONVERSATION_SCHEMA,
      maxTokens: 4000,
    },
    (value) => validateConversation(value, items.length),
  );
  return value;
}

/** Stores a conversation on the lesson, with each turn's item as its id. */
async function saveConversation(ctx: Context, lessonId: string, stored: StoredConversation): Promise<void> {
  const saved = await ctx.supabase
    .from('lessons')
    .update({ conversation: stored, conversation_at: new Date().toISOString() })
    .eq('id', lessonId);
  if (saved.error) throw new AiError(`Database error (conversation): ${saved.error.message}`, 500);
}

/**
 * Whether the app writes the conversation with a request of its own
 * (prepare_conversation) after the lesson. A lesson and its conversation
 * written in one request could pass the Edge Function's time limit with a
 * slower model. Older app versions do not send it and get both at once.
 */
function conversationLater(body: Body): boolean {
  return body.conversationLater === true;
}

/** The answer of prepare_lesson and regenerate_lesson. */
type LessonWritten = { conversationNeeded: boolean };

/**
 * Writes a lesson's content when the learner starts it: saves its items
 * (which creates their flashcards) and its run, and marks it started
 * (prepared_at). A draft written in advance (preloadLesson) is used when
 * none of its terms has meanwhile come into the course another way;
 * otherwise AI writes the lesson now.
 */
async function prepareLesson(ctx: Context, body: Body): Promise<LessonWritten> {
  const loaded = await loadLesson(ctx, uuid(body.lessonId, 'lessonId'));
  const { lesson, deckId, subject, targetLang } = loaded;
  if (lesson.prepared_at) return { conversationNeeded: false }; // already done, e.g. on another device

  const existingTerms = await deckTerms(ctx, deckId);
  const taken = new Set(existingTerms.map(termKey));
  const save = async (content: LessonContent) => {
    const saved = await ctx.supabase.rpc('save_lesson_content', {
      p_lesson_id: lesson.id,
      p_explanation: lessonRunOf(content),
      p_items: content.items,
    });
    if (saved.error) throw new AiError(`Database error (lesson): ${saved.error.message}`, 500);
  };

  let draft: LessonDraft | null = null;
  if (lesson.draft_at) {
    const row = must(
      await ctx.supabase.from('lessons').select('draft').eq('id', lesson.id).maybeSingle(),
      'Lesson',
    ) as { draft: LessonDraft | null };
    const fits =
      row.draft?.version === 1 && row.draft.content?.items?.every((item) => !taken.has(termKey(item.term)));
    if (fits) draft = row.draft;
  }
  if (draft) {
    try {
      await save(draft.content);
    } catch (error) {
      // A draft that cannot be saved must not block the lesson: write it now.
      console.error(`saving a lesson draft failed: ${error instanceof Error ? error.message : 'unknown error'}`);
      draft = null;
    }
  }
  if (!draft) await save(await writeLessonContent(ctx, 'prepare_lesson', loaded, existingTerms, body));
  // Always cleared: a draft from another device may have landed meanwhile.
  await ctx.supabase.from('lessons').update({ draft: null, draft_at: null }).eq('id', lesson.id);

  // Language courses: the conversation for the repetition, written by a call
  // of its own (in one schema with the lesson it is too large for the AI
  // service). The lesson works without it, so a failure here is only logged.
  if (subject === 'language' && targetLang !== '') {
    try {
      const fromDraft = draft?.conversation ? await draftConversation(ctx, lesson.id, draft.conversation) : null;
      if (fromDraft) await saveConversation(ctx, lesson.id, fromDraft);
      else if (conversationLater(body)) return { conversationNeeded: true };
      else await prepareConversation(ctx, body);
    } catch (error) {
      console.error(`conversation for a new lesson failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }
  return { conversationNeeded: false };
}

/** A draft's conversation with the ids of the now saved items; null when a term has no item. */
async function draftConversation(
  ctx: Context,
  lessonId: string,
  conversation: NonNullable<LessonDraft['conversation']>,
): Promise<StoredConversation | null> {
  const items = must(
    await ctx.supabase.from('items').select('id, term').eq('lesson_id', lessonId),
    'items',
  ) as { id: string; term: string }[];
  const idOf = new Map(items.map((item) => [termKey(item.term), item.id]));
  const turns = conversation.turns.map(({ term, ...turn }) => ({ ...turn, item_id: idOf.get(termKey(term)) }));
  if (turns.some((turn) => turn.item_id === undefined)) return null;
  return { ...conversation, turns: turns as StoredConversation['turns'] };
}

/**
 * Writes a lesson in advance, while the learner is still on an earlier one,
 * and keeps it as a draft (lessons.draft) without saving its items: those
 * become flashcards only when the learner starts the lesson
 * (prepareLesson). Does nothing when the lesson is started or has a draft.
 */
async function preloadLesson(ctx: Context, body: Body): Promise<void> {
  const loaded = await loadLesson(ctx, uuid(body.lessonId, 'lessonId'));
  const { lesson, deckId, subject, targetLang } = loaded;
  if (lesson.prepared_at || lesson.draft_at) return;

  const content = await writeLessonContent(ctx, 'preload_lesson', loaded, await deckTerms(ctx, deckId), body);
  // Only while the lesson is still not started (e.g. not meanwhile on another device).
  const saveDraft = async (draft: LessonDraft) => {
    const saved = await ctx.supabase
      .from('lessons')
      .update({ draft, draft_at: new Date().toISOString() })
      .eq('id', lesson.id)
      .is('prepared_at', null);
    if (saved.error) throw new AiError(`Database error (draft): ${saved.error.message}`, 500);
  };
  // Saved before the conversation is written: if the request runs out of
  // time during the conversation, the lesson itself is kept.
  await saveDraft({ version: 1, content, conversation: null });
  if (subject === 'language' && targetLang !== '') {
    try {
      const written = await writeConversation(ctx, 'preload_lesson', loaded, content.items, body);
      await saveDraft({
        version: 1,
        content,
        conversation: {
          ...written,
          turns: written.turns.map(({ item, ...turn }) => ({ ...turn, term: content.items[item].term })),
        },
      });
    } catch (error) {
      // Written when the lesson starts instead.
      console.error(`conversation for a preloaded lesson failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }
}

/**
 * Writes a lesson that was already started anew, e.g. after the learner chose
 * another AI model: new units, examples, exercises (and conversation in a
 * language course). Its items stay as they are, since they are flashcards
 * with a review history; the new lesson must teach exactly those. Only
 * lessons.explanation (and the conversation) is replaced.
 */
async function regenerateLesson(ctx: Context, body: Body): Promise<LessonWritten> {
  const { lesson, course, deckId, subject, targetLang } = await loadLesson(
    ctx,
    uuid(body.lessonId, 'lessonId'),
  );
  if (!lesson.prepared_at) throw new AiError('Start the lesson first', 409);
  const kept = must(
    await ctx.supabase
      .from('items')
      .select('kind, term, meaning, notes')
      .eq('lesson_id', lesson.id)
      .order('created_at'),
    'items',
  ) as { kind: string; term: string; meaning: string; notes: string | null }[];
  if (kept.length === 0) throw new AiError('This lesson has no items to keep', 409);

  const key = (term: string) => term.normalize('NFC').trim().toLowerCase();
  const keptKeys = new Set(kept.map((item) => key(item.term)));
  const terms = must(
    await ctx.supabase.from('items').select('term').eq('deck_id', deckId).order('created_at').limit(1000),
    'items',
  ) as { term: string }[];
  // The rest of the course: none of these may appear as an item.
  const otherTerms = terms.map((t) => t.term).filter((term) => !keptKeys.has(key(term)));
  const outline = outlineOf(await loadOutline(ctx, course.id));
  const lang = await courseLang(ctx, course, body);

  const { value: content } = await runAi(
    ctx,
    'regenerate_lesson',
    {
      tier: 'light',
      system: inLanguage(lessonSystem(subject, targetLang), lang),
      messages: [
        {
          role: 'user',
          content: lessonUser({
            goal: course.goal,
            level: course.level,
            courseTitle: course.title ?? '',
            outline,
            lesson,
            existingTerms: otherTerms,
            material: await lessonMaterial(ctx, course, lesson, lang),
            keepItems: kept,
          }),
        },
      ],
      schema: lessonContentSchema(subject),
      maxTokens: 16_000,
    },
    (value) => {
      const checked = validateLessonContent(value, subject, otherTerms);
      return checked.ok ? keepsTerms(checked.value, kept.map((item) => item.term)) : checked;
    },
  );

  const saved = await ctx.supabase
    .from('lessons')
    .update({ explanation: lessonRunOf(content) })
    .eq('id', lesson.id);
  if (saved.error) throw new AiError(`Database error (lesson): ${saved.error.message}`, 500);

  // As for a new lesson: the conversation is written by a call of its own,
  // and the lesson works without it.
  if (subject === 'language' && targetLang !== '') {
    if (conversationLater(body)) return { conversationNeeded: true };
    try {
      await prepareConversation(ctx, body);
    } catch (error) {
      console.error(`conversation for a regenerated lesson failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }
  return { conversationNeeded: false };
}

async function generatePractice(ctx: Context, body: Body): Promise<void> {
  const { lesson, course, subject, targetLang } = await loadLesson(
    ctx,
    uuid(body.lessonId, 'lessonId'),
  );
  if (!lesson.prepared_at) throw new AiError('Start the lesson first', 409);
  const items = must(
    await ctx.supabase
      .from('items')
      .select('id, kind, term, meaning, notes')
      .eq('lesson_id', lesson.id)
      .order('term'),
    'items',
  ) as { id: string; kind: string; term: string; meaning: string; notes: string | null }[];
  if (items.length === 0) throw new AiError('This lesson has no items to practise', 409);

  // Proficiency per item id, computed by the app (src/lib/proficiency.ts).
  const given = (typeof body.proficiency === 'object' && body.proficiency !== null
    ? body.proficiency
    : {}) as Record<string, unknown>;
  const withProficiency = items.map((item) => {
    const score = given[item.id];
    return {
      ...item,
      proficiency: typeof score === 'number' && score >= 0 && score <= 1 ? score : 0,
    };
  });

  const lang = await courseLang(ctx, course, body);
  const { value: practice } = await runAi(
    ctx,
    'generate_practice',
    {
      tier: 'light',
      system: inLanguage(PRACTICE_SYSTEM, lang),
      messages: [
        {
          role: 'user',
          content: practiceUser({
            courseTitle: course.title ?? '',
            lesson,
            targetLang: subject === 'language' ? targetLang : '',
            items: withProficiency,
            material: await lessonMaterial(ctx, course, lesson, lang),
          }),
        },
      ],
      schema: practiceSchema(subject),
      maxTokens: 8000,
    },
    (value) => validatePractice(value, items.length, subject),
  );

  const stored: StoredPractice = {
    questions: practice.questions.map(({ item, ...question }) => ({
      ...question,
      item_id: items[item].id,
    })),
  };
  const saved = await ctx.supabase
    .from('lessons')
    .update({ practice: stored, practice_at: new Date().toISOString() })
    .eq('id', lesson.id);
  if (saved.error) throw new AiError(`Database error (practice): ${saved.error.message}`, 500);
}

async function chat(ctx: Context, body: Body): Promise<void> {
  const course = await loadCourse(ctx, uuid(body.courseId, 'courseId'));
  if (!course.planned_at) throw new AiError('The course has no plan yet', 409);
  const text = typeof body.message === 'string' ? body.message.normalize('NFC').trim() : '';
  if (text === '') throw new AiError('The message is empty', 400);
  if (text.length > LIMITS.chatMessage) {
    throw new AiError(`The message is longer than ${LIMITS.chatMessage} characters`, 400);
  }

  const recent = must(
    await ctx.supabase
      .from('course_messages')
      .select('role, content')
      .eq('course_id', course.id)
      .order('created_at', { ascending: false })
      .limit(CHAT_HISTORY),
    'messages',
  ) as AiMessage[];
  const history = recent.reverse();
  // A conversation sent to the model starts with the learner.
  while (history.length > 0 && history[0].role !== 'user') history.shift();

  const asked = await ctx.supabase
    .from('course_messages')
    .insert({ course_id: course.id, role: 'user', content: text });
  if (asked.error) throw new AiError(`Database error (message): ${asked.error.message}`, 500);

  const { value: reply } = await runAi(
    ctx,
    'chat',
    {
      tier: 'light',
      system: inLanguage(
        tutorSystem({
        courseTitle: course.title ?? '',
        summary: course.summary ?? '',
        goal: course.goal,
        level: course.level,
        minutesPerDay: course.minutes_per_day,
          scheduled: course.scheduled,
          outline: outlineOf(await loadOutline(ctx, course.id)),
        }),
        await courseLang(ctx, course, body),
      ),
      messages: [...history, { role: 'user', content: text }],
      schema: TUTOR_REPLY_SCHEMA,
      maxTokens: 4000,
    },
    validateTutorReply,
  );

  const answered = await ctx.supabase.from('course_messages').insert({
    course_id: course.id,
    role: 'assistant',
    content: reply.reply,
    plan_change: reply.plan_change || null,
  });
  if (answered.error) throw new AiError(`Database error (reply): ${answered.error.message}`, 500);
}

const MEDIA_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

/**
 * Loads an uploaded file from Storage as the logged-in user, so the bucket's
 * policies decide whether it may be read (only files in the user's folder).
 */
async function loadUpload(ctx: Context, path: string): Promise<AiAttachment> {
  const mediaType = MEDIA_TYPES[path.split('.').pop()?.toLowerCase() ?? ''];
  if (!mediaType) throw new AiError('This kind of file cannot be read. Use a photo or a PDF.', 400);
  const { data, error } = await ctx.supabase.storage.from('uploads').download(path);
  if (error || !data) throw new AiError('The uploaded file was not found.', 404);
  const bytes = new Uint8Array(await data.arrayBuffer());
  if (bytes.length > LIMITS.uploadBytes) throw new AiError('The file is larger than 10 MB.', 400);
  // Checked before the model is called: an empty file would only cost a failed request.
  if (bytes.length < 200) {
    throw new AiError('The uploaded file is empty. Delete it and add it again.', 400);
  }
  // btoa takes a string of bytes; building it in pieces keeps large files
  // from overflowing the argument list.
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return { mediaType, base64: btoa(binary) };
}

/**
 * Reads the next unread part of a file and appends it to the source's text.
 * The app calls this until the file is read (read_at set). Reading in parts
 * keeps every call well under the time an Edge Function may run, and a file
 * half read can be continued later.
 */
async function readMaterial(ctx: Context, body: Body): Promise<void> {
  const source = must(
    await ctx.supabase
      .from('sources')
      .select('id, title, storage_path, part_paths, parts_read, text, read_at')
      .eq('id', uuid(body.sourceId, 'sourceId'))
      .maybeSingle(),
    'File',
  ) as {
    id: string;
    title: string;
    storage_path: string | null;
    part_paths: string[];
    parts_read: number;
    text: string | null;
    read_at: string | null;
  };
  if (source.read_at) return; // already read, e.g. on another device
  // Files uploaded before parts existed are one part: the whole file.
  const paths =
    source.part_paths.length > 0 ? source.part_paths : source.storage_path ? [source.storage_path] : [];
  if (paths.length === 0) throw new AiError('This source has no file', 409);
  const index = Math.min(source.parts_read, paths.length - 1);

  const file = await loadUpload(ctx, paths[index]);
  const { value: reading } = await runAi(
    ctx,
    'read_material',
    {
      tier: 'read',
      system: READ_SYSTEM,
      messages: [{ role: 'user', content: readUser(source.title, index + 1, paths.length) }],
      attachments: [file],
      schema: MATERIAL_READING_SCHEMA,
      maxTokens: 16_000,
    },
    validateMaterialReading,
  );
  if (!reading.readable && paths.length === 1) {
    throw new AiError('The file could not be read. Try a sharper photo with more light.', 422);
  }

  // An unreadable part of a longer file is marked, not fatal: the rest is still worth having.
  const partText = reading.readable ? reading.text : `[Part ${index + 1} of the file could not be read.]`;
  const done = index + 1 >= paths.length;
  const saved = await ctx.supabase
    .from('sources')
    .update({
      text: source.text ? `${source.text}\n\n${partText}` : partText,
      parts_read: index + 1,
      read_at: done ? new Date().toISOString() : null,
      // The first part names the file and says what it is.
      ...(index === 0 && reading.readable && { title: reading.title, role: reading.role }),
    })
    .eq('id', source.id)
    // Two devices reading the same file must not append the same part twice.
    .eq('parts_read', source.parts_read);
  if (saved.error) throw new AiError(`Database error (file): ${saved.error.message}`, 500);
}

async function checkHomework(ctx: Context, body: Body): Promise<void> {
  const homework = must(
    await ctx.supabase
      .from('homework')
      .select('id, course_id, task, task_path, solution_paths, mode')
      .eq('id', uuid(body.homeworkId, 'homeworkId'))
      .maybeSingle(),
    'Homework',
  ) as {
    id: string;
    course_id: string;
    task: string | null;
    task_path: string | null;
    solution_paths: string[];
    mode: HomeworkMode;
  };
  if (homework.solution_paths.length === 0) {
    throw new AiError('Add a photo of your solution first', 409);
  }
  const course = await loadCourse(ctx, homework.course_id);

  // A typed task wins over a photo of it; the photo is only read when needed.
  const taskPhoto = homework.task ? null : homework.task_path;
  const paths = [...(taskPhoto ? [taskPhoto] : []), ...homework.solution_paths];
  const attachments = await Promise.all(paths.map((path) => loadUpload(ctx, path)));

  const { value: check, model } = await runAi(
    ctx,
    'check_homework',
    {
      tier: 'plan',
      system: inLanguage(homeworkSystem(homework.mode), await courseLang(ctx, course, body)),
      messages: [
        {
          role: 'user',
          content: homeworkUser({
            courseTitle: course.title ?? '',
            goal: course.goal,
            task: homework.task,
            pages: homework.solution_paths.length,
          }),
        },
      ],
      attachments,
      schema: HOMEWORK_CHECK_SCHEMA,
      maxTokens: 16_000,
    },
    (value) => validateHomeworkCheck(value, homework.mode),
  );

  const result: HomeworkResult = {
    verdict: check.verdict,
    score: check.score,
    summary: check.summary,
    steps: check.steps,
    hint: check.hint,
  };
  const saved = await ctx.supabase
    .from('homework')
    .update({
      task: homework.task ?? (check.task || null),
      transcription: check.transcription,
      result,
      model,
      checked_at: new Date().toISOString(),
    })
    .eq('id', homework.id);
  if (saved.error) throw new AiError(`Database error (homework): ${saved.error.message}`, 500);
}

/**
 * Writes a conversation for a lesson of a language course: a situation and
 * a few turns, each a line of the partner and the answers that fit. Called
 * when the learner opens the conversation, and again for a new one.
 */
async function prepareConversation(ctx: Context, body: Body): Promise<void> {
  const loaded = await loadLesson(ctx, uuid(body.lessonId, 'lessonId'));
  const { lesson, subject, targetLang } = loaded;
  if (subject !== 'language' || targetLang === '') {
    throw new AiError('Conversations are only for language courses', 409);
  }
  if (!lesson.prepared_at) throw new AiError('Start the lesson first', 409);
  const items = must(
    await ctx.supabase
      .from('items')
      .select('id, kind, term, meaning, notes')
      .eq('lesson_id', lesson.id)
      .order('term'),
    'items',
  ) as (ItemText & { id: string })[];
  if (items.length === 0) throw new AiError('This lesson has no items to practise', 409);

  const conversation = await writeConversation(ctx, 'prepare_conversation', loaded, items, body);
  await saveConversation(ctx, lesson.id, {
    ...conversation,
    turns: conversation.turns.map(({ item, ...turn }) => ({ ...turn, item_id: items[item].id })),
  });
}

/**
 * Translates the words of Korean sentences of a lesson in their sentence,
 * for tapping a word. Sentences already translated for this learner and
 * language are skipped; the rest are asked in one call and stored in
 * sentence_glosses, where the app reads them.
 */
async function glossSentenceWords(ctx: Context, body: Body): Promise<void> {
  const course = await loadCourse(ctx, uuid(body.courseId, 'courseId'));
  if (!Array.isArray(body.sentences)) throw new AiError('sentences is missing', 400);
  const sentences = [
    ...new Set(
      body.sentences
        .filter((value): value is string => typeof value === 'string')
        .flatMap((value) => sentencesIn(value))
        .filter((sentence) => glossWords(sentence).length > 0),
    ),
  ].slice(0, GLOSS_LIMITS.sentences);
  if (sentences.length === 0) return;
  const lang = (await courseLang(ctx, course, body)) ?? 'en';

  const cached = must(
    await ctx.supabase.from('sentence_glosses').select('sentence').eq('lang', lang).in('sentence', sentences),
    'translations',
  ) as { sentence: string }[];
  const known = new Set(cached.map((row) => row.sentence));
  const missing = sentences.filter((sentence) => !known.has(sentence));
  if (missing.length === 0) return;

  const { value: glosses } = await runAi(
    ctx,
    'gloss_sentences',
    {
      tier: 'light',
      system: inLanguage(GLOSS_SYSTEM, lang),
      messages: [
        { role: 'user', content: glossUser(
            missing.map((sentence) => ({ sentence, words: glossWords(sentence) })),
            lang,
          ) },
      ],
      schema: GLOSS_SCHEMA,
      maxTokens: 8000,
    },
    (value) => validateGlosses(value, missing),
  );

  // Written with the service role: learners cannot write translations
  // themselves, so only checked AI answers are stored.
  const saved = await ctx.supabaseAdmin.from('sentence_glosses').upsert(
    glosses.map((g) => ({ user_id: userId(ctx), lang, sentence: g.sentence, words: g.words })),
    { onConflict: 'user_id,lang,sentence', ignoreDuplicates: true },
  );
  if (saved.error) throw new AiError(`Database error (translations): ${saved.error.message}`, 500);
}

/**
 * Checks an answer the app could not match with its model answers (a
 * conversation turn, a typed translation, or a flashcard typed in Korean,
 * where another word with the same meaning counts). Unlike the other tasks
 * it stores nothing: the verdict goes back to the app at once, which records
 * the answer with it. A flashcard may belong to no course; its feedback is
 * then in the app's language.
 */
async function checkAnswer(ctx: Context, body: Body): Promise<AnswerCheck> {
  const kind = body.kind === 'talk' || body.kind === 'translate' || body.kind === 'flashcard' ? body.kind : null;
  if (!kind) throw new AiError('kind is missing', 400);
  const course =
    kind === 'flashcard' && (body.courseId === undefined || body.courseId === null)
      ? null
      : await loadCourse(ctx, uuid(body.courseId, 'courseId'));
  const text = (value: unknown, name: string, optional = false) => {
    const cleaned = typeof value === 'string' ? value.normalize('NFC').trim() : '';
    if (cleaned === '' && !optional) throw new AiError(`${name} is missing`, 400);
    if (cleaned.length > ANSWER_CHECK_LIMITS.text) throw new AiError(`${name} is too long`, 400);
    return cleaned;
  };
  const answers = Array.isArray(body.answers)
    ? body.answers.slice(0, ANSWER_CHECK_LIMITS.answers).map((a, i) => text(a, `answers[${i}]`))
    : [];
  if (answers.length === 0) throw new AiError('answers is missing', 400);

  const { value } = await runAi(
    ctx,
    'check_answer',
    {
      tier: 'light',
      system: inLanguage(ANSWER_CHECK_SYSTEM, course ? await courseLang(ctx, course, body) : langOf(body)),
      messages: [
        {
          role: 'user',
          content: answerCheckUser({
            kind,
            prompt: text(body.prompt, 'prompt'),
            scenario: text(body.scenario, 'scenario', true),
            hint: text(body.hint, 'hint', true),
            free: kind === 'talk' && body.free === true,
            answers,
            given: text(body.given, 'given'),
          }),
        },
      ],
      schema: ANSWER_CHECK_SCHEMA,
      maxTokens: 1000,
    },
    validateAnswerCheck,
  );
  return value;
}

/**
 * Suggests the missing milestones of a project's roadmap. Nothing is stored:
 * the draft goes back to the app, where the learner edits it and adds what
 * they keep (as milestones they could have typed themselves).
 */
async function suggestRoadmap(ctx: Context, body: Body): Promise<SuggestedMilestones> {
  const courseId = uuid(body.courseId, 'courseId');
  const project = must(
    await ctx.supabase
      .from('courses')
      .select('id, kind, title, goal, why, target_date')
      .eq('id', courseId)
      .maybeSingle(),
    'Project',
  ) as { kind: string; title: string | null; goal: string; why: string | null; target_date: string | null };
  if (project.kind !== 'project') throw new AiError('Only a project has a roadmap to suggest', 400);
  if (project.goal.trim() === '') throw new AiError('Write the project\'s goal first', 400);
  const milestones = must(
    await ctx.supabase
      .from('milestones')
      .select('title, reached_at')
      .eq('course_id', courseId)
      .order('position'),
    'milestones',
  ) as { title: string; reached_at: string | null }[];
  const room = SUGGEST_MAX_MILESTONES - milestones.length;
  if (room <= 0) throw new AiError('The roadmap is full', 400);

  const { value } = await runAi(
    ctx,
    'suggest_roadmap',
    {
      tier: 'light',
      system: inLanguage(SUGGEST_ROADMAP_SYSTEM, langOf(body)),
      messages: [
        {
          role: 'user',
          content: suggestRoadmapUser({
            name: project.title ?? '',
            goal: project.goal,
            why: project.why ?? '',
            targetDate: project.target_date,
            today: isoDay(body.today),
            existing: milestones.map((m) => ({ title: m.title, reached: m.reached_at !== null })),
            room,
          }),
        },
      ],
      schema: SUGGEST_ROADMAP_SCHEMA,
      maxTokens: 1000,
    },
    (answer) => validateSuggestedMilestones(answer, room),
  );
  return value;
}

/**
 * Suggests 2 to 4 activities outside the app: for a stage of a course
 * (`stage`) or a milestone of a project (`milestoneId`). A draft, like
 * suggestRoadmap.
 */
async function suggestActivities(ctx: Context, body: Body): Promise<SuggestedActivities> {
  const course = await loadCourse(ctx, uuid(body.courseId, 'courseId'));
  let part: { kind: 'stage' | 'milestone'; title: string; outcome: string };
  let lessons: { title: string; objectives: string[] }[] = [];
  let existing: { title: string }[];
  let lang: AppLanguage | null;
  if (course.kind === 'project') {
    const milestoneId = uuid(body.milestoneId, 'milestoneId');
    const milestone = must(
      await ctx.supabase
        .from('milestones')
        .select('title')
        .eq('id', milestoneId)
        .eq('course_id', course.id)
        .maybeSingle(),
      'Milestone',
    ) as { title: string };
    part = { kind: 'milestone', title: milestone.title, outcome: '' };
    existing = must(
      await ctx.supabase.from('activities').select('title').eq('milestone_id', milestoneId),
      'activities',
    ) as { title: string }[];
    lang = langOf(body);
  } else {
    const stages = (course.roadmap ?? []) as { title: string; outcome?: string }[];
    const stage = body.stage;
    if (typeof stage !== 'number' || !Number.isInteger(stage) || stage < 0 || stage >= stages.length) {
      throw new AiError('stage is missing', 400);
    }
    part = { kind: 'stage', title: stages[stage].title, outcome: stages[stage].outcome ?? '' };
    lessons = (await loadOutline(ctx, course.id))
      .filter((l) => l.stage === stage)
      .map((l) => ({ title: l.title, objectives: l.objectives ?? [] }));
    existing = must(
      await ctx.supabase.from('activities').select('title').eq('course_id', course.id).eq('stage', stage),
      'activities',
    ) as { title: string }[];
    lang = await courseLang(ctx, course, body);
  }

  const { value } = await runAi(
    ctx,
    'suggest_activities',
    {
      tier: 'light',
      system: inLanguage(SUGGEST_ACTIVITIES_SYSTEM, lang),
      messages: [
        {
          role: 'user',
          content: suggestActivitiesUser({
            name: course.title ?? '',
            goal: course.goal,
            part,
            lessons,
            existing: existing.map((a) => a.title),
          }),
        },
      ],
      schema: SUGGEST_ACTIVITIES_SCHEMA,
      maxTokens: 1000,
    },
    validateSuggestedActivities,
  );
  return value;
}

/** The device's date sent by the app ("YYYY-MM-DD"), or the server's. */
function isoDay(value: unknown): string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : new Date().toISOString().slice(0, 10);
}

type ModelInfo = { name: string; inputPerM: number | null; outputPerM: number | null };

/** OpenRouter's public model list (names, prices), kept while the function instance lives. */
let modelInfo: { at: number; byId: Map<string, ModelInfo> } | null = null;

async function loadModelInfo(): Promise<Map<string, ModelInfo>> {
  if (modelInfo && Date.now() - modelInfo.at < 60 * 60 * 1000) return modelInfo.byId;
  const byId = new Map<string, ModelInfo>();
  try {
    const response = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(10_000) });
    const list = ((await response.json()) as { data?: unknown[] }).data ?? [];
    for (const entry of list) {
      const m = entry as { id?: string; name?: string; pricing?: { prompt?: string; completion?: string } };
      if (!m.id) continue;
      const perM = (price?: string) => (price === undefined || isNaN(Number(price)) ? null : Number(price) * 1e6);
      byId.set(m.id, { name: m.name ?? m.id, inputPerM: perM(m.pricing?.prompt), outputPerM: perM(m.pricing?.completion) });
    }
    modelInfo = { at: Date.now(), byId };
  } catch {
    // Without the list the ids are shown without names and prices.
  }
  return byId;
}

/**
 * Per choosable tier (light, plan): the server's standard and the allowed
 * models (secrets AI_LIGHT_MODELS, AI_PLAN_MODELS) with names and prices,
 * the learner's choice, and their own calls and average cost per model over
 * the last 30 days, for comparing. No AI call, no usage row.
 */
async function listModels(ctx: Context): Promise<unknown> {
  const [info, chosen, usage] = await Promise.all([
    loadModelInfo(),
    modelChoices(ctx),
    ctx.supabase
      .from('ai_usage')
      .select('model, cost_estimate, ok')
      .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
      .limit(5000),
  ]);
  if (usage.error) throw new AiError(`Database error (usage): ${usage.error.message}`, 500);
  const stats = new Map<string, { calls: number; failed: number; cost: number; priced: number }>();
  for (const row of usage.data as { model: string; cost_estimate: number | null; ok: boolean }[]) {
    const entry = stats.get(row.model) ?? { calls: 0, failed: 0, cost: 0, priced: 0 };
    entry.calls += 1;
    if (!row.ok) entry.failed += 1;
    if (row.cost_estimate !== null) {
      entry.cost += Number(row.cost_estimate);
      entry.priced += 1;
    }
    stats.set(row.model, entry);
  }
  const describe = (id: string) => {
    const known = info.get(id);
    const used = stats.get(id);
    return {
      id,
      name: known?.name ?? id,
      inputPerM: known?.inputPerM ?? null,
      outputPerM: known?.outputPerM ?? null,
      calls: used?.calls ?? 0,
      failed: used?.failed ?? 0,
      avgCost: used && used.priced > 0 ? used.cost / used.priced : null,
    };
  };
  const standard = getProvider();
  return Object.fromEntries(
    CHOOSABLE_TIERS.map((tier) => [
      tier,
      {
        standard: describe(standard.modelFor(tier)),
        models: allowedModels(tier).map(describe),
        chosen: chosen[tier] ?? null,
      },
    ]),
  );
}

/**
 * Suggests areas for a course's spider chart, besides those in `existing`
 * (names in the learner's editor, perhaps not saved yet). A draft: the
 * learner edits it and the app stores it.
 */
async function suggestSkills(ctx: Context, body: Body): Promise<SuggestedSkills> {
  const course = await loadCourse(ctx, uuid(body.courseId, 'courseId'));
  const existing = (Array.isArray(body.existing) ? body.existing : [])
    .filter((name): name is string => typeof name === 'string')
    .map((name) => name.normalize('NFC').trim().slice(0, SKILL_LIMITS.name))
    .filter((name) => name !== '')
    .slice(0, SKILL_LIMITS.max);
  const room = SKILL_LIMITS.max - existing.length;
  if (room <= 0) throw new AiError('The course has the most areas possible', 400);
  const lessons = must(
    await ctx.supabase.from('lessons').select('title').eq('course_id', course.id).order('position').limit(100),
    'lessons',
  ) as { title: string }[];
  const items = course.deck_id
    ? (must(
        await ctx.supabase.from('items').select('term, meaning').eq('deck_id', course.deck_id).order('created_at').limit(80),
        'items',
      ) as { term: string; meaning: string }[])
    : [];

  const { value } = await runAi(
    ctx,
    'suggest_skills',
    {
      tier: 'light',
      system: inLanguage(SUGGEST_SKILLS_SYSTEM, await courseLang(ctx, course, body)),
      messages: [
        {
          role: 'user',
          content: suggestSkillsUser({
            title: course.title ?? '',
            goal: course.goal,
            level: course.level,
            lessons: lessons.map((l) => l.title),
            items: items.map((i) => `${i.term}: ${i.meaning.slice(0, 80)}`),
            existing,
            room,
          }),
        },
      ],
      schema: SUGGEST_SKILLS_SCHEMA,
      maxTokens: 1000,
    },
    (answer) => validateSuggestedSkills(answer, existing),
  );
  return value;
}

/**
 * Sorts up to SORT_BATCH of the course's items that have no area yet into
 * its areas. Returns how many are still unsorted; no AI call when none are.
 */
async function sortSkills(ctx: Context, body: Body): Promise<{ left: number }> {
  const course = await loadCourse(ctx, uuid(body.courseId, 'courseId'));
  if (!course.deck_id) return { left: 0 };
  const skills = must(
    await ctx.supabase.from('course_skills').select('id, name').eq('course_id', course.id).order('position'),
    'areas',
  ) as { id: string; name: string }[];
  if (skills.length === 0) return { left: 0 };
  const waiting = await ctx.supabase
    .from('items')
    .select('id, kind, term, meaning', { count: 'exact' })
    .eq('deck_id', course.deck_id)
    .is('skill_id', null)
    .order('created_at')
    .limit(SORT_BATCH);
  const items = must(waiting, 'items') as { id: string; kind: string; term: string; meaning: string }[];
  if (items.length === 0) return { left: 0 };

  const { value } = await runAi(
    ctx,
    'sort_skills',
    {
      tier: 'light',
      system: SORT_SKILLS_SYSTEM,
      messages: [
        { role: 'user', content: sortSkillsUser({ title: course.title ?? '', skills: skills.map((s) => s.name), items }) },
      ],
      schema: SORT_SKILLS_SCHEMA,
      maxTokens: 4000,
    },
    (answer) => validateSortedSkills(answer, items.length, skills.length),
  );
  const saved = await Promise.all(
    skills.map(async (skill, index) => {
      const ids = value.places.filter((place) => place.skill === index).map((place) => items[place.item].id);
      if (ids.length === 0) return null;
      return (await ctx.supabase.from('items').update({ skill_id: skill.id }).in('id', ids)).error;
    }),
  );
  const failed = saved.find((error) => error !== null);
  if (failed) throw new AiError(`Database error (areas): ${failed.message}`, 500);
  return { left: (waiting.count ?? items.length) - value.places.length };
}

const TASKS: Record<string, (ctx: Context, body: Body) => Promise<unknown>> = {
  plan_course: planCourse,
  prepare_lesson: prepareLesson,
  preload_lesson: preloadLesson,
  regenerate_lesson: regenerateLesson,
  generate_practice: generatePractice,
  prepare_conversation: prepareConversation,
  chat,
  read_material: readMaterial,
  check_homework: checkHomework,
  gloss_sentences: glossSentenceWords,
  check_answer: checkAnswer,
  suggest_roadmap: suggestRoadmap,
  suggest_activities: suggestActivities,
  suggest_skills: suggestSkills,
  sort_skills: sortSkills,
  list_models: listModels,
};

/** Tasks that make no AI call: not held back by the daily limit. */
const FREE_TASKS = new Set(['list_models']);

const handle = withSupabase({ auth: 'user' }, async (req, ctx) => {
  let task = 'unknown';
  try {
    const body = (await req.json().catch(() => null)) as Body | null;
    task = typeof body?.task === 'string' ? body.task : 'unknown';
    const run = TASKS[task];
    if (!body || !run) throw new AiError('Unknown task', 400);
    if (!FREE_TASKS.has(task) && (await usageSince(ctx)) >= DAILY_CALLS) {
      throw new AiError('The daily AI limit is reached. Try again tomorrow.', 429);
    }
    const result = await run(ctx, body);
    // Most tasks store their result; checking an answer sends it back.
    return json(result === undefined ? { ok: true } : { ok: true, result });
  } catch (error) {
    if (error instanceof AiError) return json({ error: error.message }, error.status);
    // Only the error's type and message: never request or model content.
    console.error(`ai task ${task} failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    return json({ error: 'Something went wrong on the server.' }, 500);
  }
});

/**
 * Browsers ask permission (an OPTIONS "preflight" request, without the login
 * token) before calling a function on another domain, and need these CORS
 * headers on every answer. Phones do not need them.
 */
export default {
  async fetch(req: Request): Promise<Response> {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers':
        req.headers.get('Access-Control-Request-Headers') ??
        'authorization, x-client-info, apikey, content-type',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const response = await handle(req);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(cors)) headers.set(name, value);
    return new Response(response.body, { status: response.status, headers });
  },
};
