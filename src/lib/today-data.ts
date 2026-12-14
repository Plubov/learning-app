/**
 * Loads and saves the Today list. The rules are in today.ts; this file only
 * talks to the database.
 */
import { timerChoices, type Activity, type Milestone } from '@/lib/roadmap';
import { supabase } from '@/lib/supabase';
import { entryKey, finishedSince, type TodayEntry } from '@/lib/today';

/** One project or course in the planner, with what can be planned from it. */
export type PlanGroup = {
  courseId: string;
  project: string;
  /** The course's next lesson; null for projects and finished courses. */
  lesson: { lessonId: string; title: string } | null;
  /** Open activities in roadmap order. */
  activities: { id: string; title: string }[];
};

export type TodayData = {
  /** Every entry planned for some day (activities and lessons). */
  entries: TodayEntry[];
  groups: PlanGroup[];
};

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function loadTodayData(): Promise<TodayData> {
  const [courses, activities, milestones, lessons] = await Promise.all([
    supabase
      .from('courses')
      .select('id, title, goal, kind, lesson_planned_for, created_at')
      .is('removed_at', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('activities')
      .select('id, course_id, milestone_id, stage, position, title, estimate_minutes, done_at, planned_for'),
    supabase.from('milestones').select('id, course_id, position, title, due_date, reached_at'),
    supabase.from('lessons').select('id, course_id, position, title, completed_at').order('position'),
  ]);
  fail(courses.error ?? activities.error ?? milestones.error ?? lessons.error);

  const entries: TodayEntry[] = [];
  const groups: PlanGroup[] = [];
  for (const course of courses.data ?? []) {
    const project = course.title ?? course.goal;
    const own: (Activity & { plannedFor: string | null })[] = (activities.data ?? [])
      .filter((a) => a.course_id === course.id)
      .map((a) => ({
        id: a.id,
        milestoneId: a.milestone_id,
        stage: a.stage,
        position: a.position,
        title: a.title,
        estimateMinutes: a.estimate_minutes,
        doneAt: a.done_at,
        plannedFor: a.planned_for,
      }));
    const steps: Milestone[] = (milestones.data ?? [])
      .filter((m) => m.course_id === course.id)
      .map((m) => ({
        id: m.id,
        position: m.position,
        title: m.title,
        dueDate: m.due_date,
        reachedAt: m.reached_at,
      }));
    const courseLessons = (lessons.data ?? []).filter((l) => l.course_id === course.id);
    const next = courseLessons.find((l) => l.completed_at === null) ?? null;

    for (const a of own) {
      if (a.plannedFor === null) continue;
      entries.push({
        kind: 'activity',
        id: a.id,
        courseId: course.id,
        project,
        title: a.title,
        done: a.doneAt !== null,
        plannedFor: a.plannedFor,
      });
    }
    if (course.lesson_planned_for) {
      const plannedFor = course.lesson_planned_for;
      const finished = courseLessons
        .filter((l) => finishedSince(l.completed_at, plannedFor))
        .sort((a, b) => (a.completed_at ?? '').localeCompare(b.completed_at ?? ''));
      const last = finished[finished.length - 1];
      entries.push({
        kind: 'lesson',
        id: course.id,
        courseId: course.id,
        project,
        lessonId: next?.id ?? null,
        title: last?.title ?? next?.title ?? project,
        done: last !== undefined,
        plannedFor,
      });
    }
    groups.push({
      courseId: course.id,
      project,
      lesson: course.kind !== 'project' && next ? { lessonId: next.id, title: next.title } : null,
      activities: timerChoices(own, steps).flatMap((choice) =>
        choice.kind === 'activity' ? [{ id: choice.activity.id, title: choice.activity.title }] : [],
      ),
    });
  }
  return { entries, groups: groups.filter((g) => g.lesson !== null || g.activities.length > 0) };
}

/**
 * Makes `keys` (see entryKey) the plan of `today`: they are planned for
 * today, and whatever was planned for today but is not among them is
 * taken off.
 */
export async function saveTodayPlan(keys: readonly string[], current: readonly TodayEntry[], today: string) {
  const ids = (kind: 'activity' | 'lesson') =>
    keys.filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1));
  const dropped = (kind: 'activity' | 'lesson') =>
    current
      .filter((e) => e.kind === kind && e.plannedFor === today && !keys.includes(entryKey(e)))
      .map((e) => e.id);
  const steps = [
    ids('activity').length > 0 &&
      supabase.from('activities').update({ planned_for: today }).in('id', ids('activity')),
    dropped('activity').length > 0 &&
      supabase.from('activities').update({ planned_for: null }).in('id', dropped('activity')),
    ids('lesson').length > 0 &&
      supabase.from('courses').update({ lesson_planned_for: today }).in('id', ids('lesson')),
    dropped('lesson').length > 0 &&
      supabase.from('courses').update({ lesson_planned_for: null }).in('id', dropped('lesson')),
  ].filter((step) => step !== false);
  for (const { error } of await Promise.all(steps)) fail(error);
}

/** Moves entries from earlier days onto today's list. */
export async function carryOver(entries: readonly TodayEntry[], today: string) {
  await saveTodayPlan(entries.map(entryKey), [], today);
}
