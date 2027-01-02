/**
 * Loads and saves focus time and project settings. The calculations are in
 * focus.ts; this file only talks to the database.
 */
import { getDeviceId } from '@/lib/device-id';
import { weekStart, type TimeGoal } from '@/lib/focus';
import { toIsoDate } from '@/lib/streak';
import { supabase } from '@/lib/supabase';
import { deviceTimeZone } from '@/lib/time-zone';
import { lastDays, valuesByDay } from '@/lib/trend';

/** A course or project as the Focus tab sees it. */
export type FocusProject = {
  id: string;
  title: string;
  /** 'project': only a name, for time tracking. The others are learning courses. */
  kind: 'guided' | 'study' | 'project';
  /** A course needs a plan before it has exercises. */
  planned: boolean;
  goal: TimeGoal | null;
  /** All study time this week so far, today included. */
  weekMs: number;
  todayMs: number;
};

/** All study time per day over the last 7 days (oldest first, ending today). */
export type StudyWeek = { days: string[]; ms: number[] };

function kindOf(kind: string): FocusProject['kind'] {
  return kind === 'study' || kind === 'project' ? kind : 'guided';
}

function goalOf(row: { daily_minutes: number | null; weekly_minutes: number | null }): TimeGoal | null {
  if (row.daily_minutes !== null) return { per: 'day', minutes: row.daily_minutes };
  if (row.weekly_minutes !== null) return { per: 'week', minutes: row.weekly_minutes };
  return null;
}

/** A goal as the two columns of `courses` (at most one is set). */
function goalColumns(goal: TimeGoal | null) {
  return {
    daily_minutes: goal?.per === 'day' ? goal.minutes : null,
    weekly_minutes: goal?.per === 'week' ? goal.minutes : null,
  };
}

/**
 * All courses and projects with the time studied today and this week (timer,
 * long sessions, lessons, flashcards; see study_days), and the last 7 days
 * together. Those with a goal come first, then the ones worked on most.
 */
export async function loadFocus(): Promise<{ projects: FocusProject[]; week: StudyWeek }> {
  const today = toIsoDate(new Date());
  // The last 7 days always reach back to Monday.
  const days = lastDays(today);
  const monday = weekStart(today);
  const [courses, time] = await Promise.all([
    supabase
      .from('courses')
      .select('id, title, goal, kind, planned_at, daily_minutes, weekly_minutes, created_at')
      .is('removed_at', null)
      .order('created_at', { ascending: false }),
    supabase.rpc('study_days', { p_time_zone: deviceTimeZone(), p_from: days[0] }),
  ]);
  const failed = courses.error ?? time.error;
  if (failed) throw new Error(failed.message);
  const shown = new Set((courses.data ?? []).map((course) => course.id));
  const rows = (time.data ?? [])
    .filter((row) => shown.has(row.course_id))
    .map((row) => ({ courseId: row.course_id, date: row.local_date, ms: Number(row.ms) }));
  const sum = (courseId: string, from: string) =>
    rows.filter((row) => row.courseId === courseId && row.date >= from).reduce((ms, row) => ms + row.ms, 0);
  const projects = (courses.data ?? [])
    .map((course) => ({
      id: course.id,
      title: course.title ?? course.goal,
      kind: kindOf(course.kind),
      planned: course.planned_at !== null,
      goal: goalOf(course),
      weekMs: sum(course.id, monday),
      todayMs: sum(course.id, today),
    }))
    .sort((a, b) => Number(b.goal !== null) - Number(a.goal !== null) || b.weekMs - a.weekMs);
  return { projects, week: { days, ms: valuesByDay(rows, days, (row) => row.ms) } };
}

export async function loadFocusProject(courseId: string): Promise<FocusProject> {
  const project = (await loadFocus()).projects.find((p) => p.id === courseId);
  if (!project) throw new Error('Project not found');
  return project;
}

/** Creates a plain project and returns its id. Empty why or target date = none. */
export async function createProject(project: {
  name: string;
  goal: string;
  why: string;
  targetDate: string;
  timeGoal: TimeGoal | null;
}): Promise<string> {
  const title = project.name.normalize('NFC').trim();
  const why = project.why.normalize('NFC').trim();
  const { data, error } = await supabase
    .from('courses')
    .insert({
      title,
      goal: project.goal.normalize('NFC').trim(),
      why: why === '' ? null : why,
      target_date: project.targetDate.trim() === '' ? null : project.targetDate.trim(),
      kind: 'project',
      ...goalColumns(project.timeGoal),
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

/** Changes the time goal of a course or project; `name` only for projects. */
export async function updateFocusSettings(
  courseId: string,
  change: { name?: string; timeGoal?: TimeGoal | null },
): Promise<void> {
  const update: { title?: string; daily_minutes?: number | null; weekly_minutes?: number | null } = {};
  if (change.name !== undefined) update.title = change.name.normalize('NFC').trim();
  if (change.timeGoal !== undefined) Object.assign(update, goalColumns(change.timeGoal));
  let query = supabase.from('courses').update(update).eq('id', courseId);
  // A learning course keeps its own goal and title.
  if (change.name !== undefined) query = query.eq('kind', 'project');
  const { error } = await query;
  if (error) throw new Error(error.message);
}

/** Deletes a plain project and its tracked time. Learning courses are not deleted here. */
export async function deleteProject(courseId: string): Promise<void> {
  const { error } = await supabase.from('courses').delete().eq('id', courseId).eq('kind', 'project');
  if (error) throw new Error(error.message);
}

/** What a stretch of work is booked on; both null = the project as a whole. */
export type FocusTarget = { activityId: string | null; milestoneId: string | null };

/**
 * Saves one stretch of uninterrupted work, booked on an activity, a
 * milestone or the project as a whole. Stretches under a second are skipped.
 */
export async function saveFocusTime(
  courseId: string,
  startedAt: number,
  endedAt: number,
  target: FocusTarget = { activityId: null, milestoneId: null },
): Promise<void> {
  if (endedAt - startedAt < 1000) return;
  const { error } = await supabase.from('focus_time').insert({
    course_id: courseId,
    activity_id: target.activityId,
    milestone_id: target.milestoneId,
    started_at: new Date(startedAt).toISOString(),
    ended_at: new Date(endedAt).toISOString(),
    device_id: await getDeviceId(),
  });
  if (error) throw new Error(error.message);
}

/** All time ever spent on a project or course, by kind (see course_time in the migrations). */
export type CourseTime = {
  /** Focus timer time. */
  timerMs: number;
  /** Answer time in the course's lessons and practice. */
  lessonMs: number;
  /** Answer time of flashcard reviews of the course's deck. */
  reviewMs: number;
};

export async function loadCourseTime(courseId: string): Promise<CourseTime> {
  const { data, error } = await supabase.rpc('course_time', { p_course_id: courseId });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  return {
    timerMs: Number(row?.timer_ms ?? 0),
    lessonMs: Number(row?.lesson_ms ?? 0),
    reviewMs: Number(row?.review_ms ?? 0),
  };
}
