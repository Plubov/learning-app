/**
 * Loads the rounds of a long exercise session (see long-session.ts). Every
 * round is made from what is already written for the course; AI is only
 * asked when the next lesson has not been written yet.
 */
import type { StoredConversation } from '@/lib/course-content';
import { loadCourseItems, loadHomeCourses, loadLessonDetail, type CourseItems } from '@/lib/courses';
import { dailyPlan, type DailyPart } from '@/lib/daily-session';
import { gymItems } from '@/lib/gym';
import type { FlowPage } from '@/lib/lesson-flow';
import { loadLessonPart, type LessonPart } from '@/lib/lesson-part';
import { preloadLesson } from '@/lib/lesson-preload';
import { buildLessonRun, reviewStopRun, talkExercises, teachUnits } from '@/lib/lesson-run';
import { finalTest, itemsIn, nextRound, withoutTest, type RoundKind } from '@/lib/long-session';
import { loadSessionCards } from '@/lib/session-cards';
import { supabase } from '@/lib/supabase';

/** Flashcards in one round; the rest stay due for a later round. */
export const CARDS_PER_ROUND = 20;
/** A later flashcard round needs at least this many cards to be worth it. */
const MIN_MORE_CARDS = 5;
/** Conversations in one round. */
const TALKS_PER_ROUND = 2;
/** With fewer items a round has no wrong options to offer. */
const MIN_ITEMS = 4;

/** What the session has done so far, so rounds vary. Filled by nextReadyRound. */
export type SessionMemory = {
  /** Items asked about. */
  seen: Set<string>;
  /** Lessons whose conversation was used. */
  talked: Set<string>;
  /** Earlier lessons practised again. */
  repeated: Set<string>;
  /** Kinds that turned out to have nothing (or failed): not tried again. */
  skip: Set<RoundKind>;
};

export function newMemory(): SessionMemory {
  return { seen: new Set(), talked: new Set(), repeated: new Set(), skip: new Set() };
}

export type Round =
  | { kind: 'cards'; deckId: string }
  | {
      kind: Exclude<RoundKind, 'cards'>;
      /** The lesson's title, for lesson rounds. */
      title: string | null;
      part: LessonPart;
    };

type Situation = {
  deckId: string;
  dueCards: number;
  /** The next lesson or review stop; null when none is open. */
  next: DailyPart | null;
  course: CourseItems;
  /** Finished lessons, in order. */
  finished: { id: string; conversation: StoredConversation | null }[];
};

async function loadSituation(courseId: string): Promise<Situation> {
  const [own, courses, course] = await Promise.all([
    supabase
      .from('courses')
      .select('deck_id, lessons(id, position, completed_at, conversation)')
      .eq('id', courseId)
      .single()
      .overrideTypes<
        {
          deck_id: string | null;
          lessons: {
            id: string;
            position: number;
            completed_at: string | null;
            conversation: StoredConversation | null;
          }[];
        },
        { merge: false }
      >(),
    loadHomeCourses(),
    loadCourseItems(courseId),
  ]);
  if (own.error) throw new Error(own.error.message);
  const deckId = own.data.deck_id;
  if (!deckId) throw new Error('Course not found');
  const cards = await loadSessionCards(0, deckId);
  return {
    deckId,
    dueCards: cards.cards.length,
    next: dailyPlan(
      courses.filter((c) => c.id === courseId),
      0,
    )?.part ?? null,
    course,
    finished: own.data.lessons
      .filter((lesson) => lesson.completed_at !== null)
      .sort((a, b) => a.position - b.position),
  };
}

/** Finished lessons whose conversation this session has not used. */
function openTalks(now: Situation, memory: SessionMemory) {
  const ids = new Set(now.course.items.map((item) => item.id));
  return now.finished.filter(
    (lesson) => !memory.talked.has(lesson.id) && talkExercises(lesson.conversation, ids).length > 0,
  );
}

/** A round made from the course's items, whose answers belong to several lessons. */
function mixedPart(courseId: string, course: CourseItems, pages: FlowPage[]): LessonPart {
  const lessonOf = new Map(course.items.map((item) => [item.id, item.lessonId]));
  return {
    pages,
    lessonOf: (itemId) => lessonOf.get(itemId),
    lang: course.lang,
    targetLang: course.targetLang,
    calm: course.study,
    courseId,
    // Nothing to record besides the answers.
    finish: async () => {},
  };
}

/** Builds one round; null when it turns out there is nothing to do in it. */
async function prepare(
  courseId: string,
  kind: RoundKind,
  now: Situation,
  memory: SessionMemory,
): Promise<Round | null> {
  const { course } = now;
  switch (kind) {
    case 'cards':
      return { kind, deckId: now.deckId };
    case 'lesson': {
      if (!now.next) return null;
      const part = await loadLessonPart(now.next);
      // Its conversation is part of the lesson: not a second time in this session.
      if (now.next.kind === 'lesson') {
        memory.talked.add(now.next.lessonId);
        memory.repeated.add(now.next.lessonId);
      }
      return { kind, title: now.next.kind === 'lesson' ? now.next.title : null, part };
    }
    case 'weak': {
      const unseen = course.items.filter((item) => !memory.seen.has(item.id));
      const items = gymItems(unseen.length >= MIN_ITEMS ? unseen : course.items);
      const { pages } = reviewStopRun({ ...course, items });
      return pages.length === 0 ? null : { kind, title: null, part: mixedPart(courseId, course, pages) };
    }
    case 'talk': {
      const ids = new Set(course.items.map((item) => item.id));
      const lessons = openTalks(now, memory)
        .map((lesson) => ({ lesson, order: Math.random() }))
        .sort((a, b) => a.order - b.order)
        .slice(0, TALKS_PER_ROUND)
        .map(({ lesson }) => lesson);
      lessons.forEach((lesson) => memory.talked.add(lesson.id));
      const pages = lessons
        .flatMap((lesson) => talkExercises(lesson.conversation, ids))
        .map((exercise): FlowPage => ({ kind: 'exercise', exercise, retry: false }));
      return pages.length === 0 ? null : { kind, title: null, part: mixedPart(courseId, course, pages) };
    }
    case 'again': {
      // The lesson whose words sit worst.
      const weakness = (lessonId: string) => {
        const own = course.items.filter((item) => item.lessonId === lessonId);
        return own.length === 0 ? 1 : own.reduce((sum, item) => sum + item.proficiency, 0) / own.length;
      };
      const id = now.finished
        .map((lesson) => lesson.id)
        .filter((lessonId) => !memory.repeated.has(lessonId))
        .sort((a, b) => weakness(a) - weakness(b))[0];
      if (!id) return null;
      memory.repeated.add(id);
      const lesson = await loadLessonDetail(id);
      if (!lesson.explanation) return null;
      const source = {
        ...lesson,
        explanation: lesson.explanation,
        conversation: memory.talked.has(id) ? null : lesson.conversation,
      };
      memory.talked.add(id);
      const pages = withoutTest(buildLessonRun(source, 'practice'));
      if (pages.length === 0) return null;
      const taught = teachUnits(source);
      return {
        kind,
        title: lesson.title,
        part: { ...mixedPart(courseId, course, pages), teachFor: (itemId) => taught.get(itemId) },
      };
    }
    case 'test': {
      const pages = finalTest(course, memory.seen);
      return pages.length === 0 ? null : { kind, title: null, part: mixedPart(courseId, course, pages) };
    }
  }
}

/**
 * The next round of the session, ready to run; null when the session is
 * over. A kind that has nothing to do is skipped. A lesson that could not
 * be prepared (the AI failed) is skipped as well: the session goes on with
 * the other rounds, and the lesson waits for the next time.
 */
export async function nextReadyRound(
  courseId: string,
  state: { minutes: number; elapsedMs: number; done: readonly RoundKind[] },
  memory: SessionMemory,
): Promise<Round | null> {
  const now = await loadSituation(courseId);
  for (;;) {
    const open = (kind: RoundKind, something: boolean) => something && !memory.skip.has(kind);
    const hadCards = state.done.includes('cards');
    const kind = nextRound({
      ...state,
      available: {
        cards: open('cards', now.dueCards >= (hadCards ? MIN_MORE_CARDS : 1)),
        lesson: open('lesson', now.next !== null),
        weak: open('weak', now.course.items.length >= MIN_ITEMS),
        talk: open('talk', openTalks(now, memory).length > 0),
        again: open('again', now.finished.some((lesson) => !memory.repeated.has(lesson.id))),
      },
    });
    if (kind === null) return null;
    // While another round runs, a lesson not written yet is written in advance.
    if (kind !== 'lesson' && kind !== 'test' && now.next?.kind === 'lesson') preloadLesson(now.next.lessonId);
    let round: Round | null = null;
    try {
      round = await prepare(courseId, kind, now, memory);
    } catch (reason) {
      if (kind !== 'lesson') throw reason;
    }
    if (round) {
      if (round.kind !== 'cards') itemsIn(round.part.pages).forEach((id) => memory.seen.add(id));
      return round;
    }
    if (kind === 'test') return null;
    // 'again' tries the next lesson; the others have nothing more to offer.
    if (kind !== 'again') memory.skip.add(kind);
  }
}
