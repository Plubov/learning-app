/**
 * Loads and saves focus time and project settings. The calculations are in
 * focus.ts; this file only talks to the database.
 */
import { isArea, type Area } from '@/lib/areas';
import { getDeviceId } from '@/lib/device-id';
import { toIsoDate } from '@/lib/streak';
import { supabase } from '@/lib/supabase';
import { deviceTimeZone } from '@/lib/time-zone';
import { focusByDay, lastDays } from '@/lib/trend';

/** A course or project as the focus timer sees it. */
export type FocusProject = {
  id: string;
  title: string;
  /** 'project': only a name, for time tracking. The others are learning courses. */
  kind: 'guided' | 'study' | 'project';
  weeklyMinutes: number | null;
  /** Area of life (spider chart on Stats); null = none. */
  area: Area | null;
  /** Time this week so far, today included. */
  weekMs: number;
  todayMs: number;
};

function kindOf(kind: string): FocusProject['kind'] {
  return kind === 'study' || kind === 'project' ? kind : 'guided';
}

/**
 * All courses and projects with this week's time. Those with a weekly goal
 * come first, then the ones worked on most this week.
 */
export async function loadFocusProjects(): Promise<FocusProject[]> {
  const [courses, totals] = await Promise.all([
    supabase
      .from('courses')
      .select('id, title, goal, kind, weekly_minutes, area, created_at')
      .is('removed_at', null)
      .order('created_at', { ascending: false }),
    supabase.rpc('focus_totals', { p_time_zone: deviceTimeZone(), p_today: toIsoDate(new Date()) }),
  ]);
  const failed = courses.error ?? totals.error;
  if (failed) throw new Error(failed.message);
  const byCourse = new Map((totals.data ?? []).map((row) => [row.course_id, row]));
  return (courses.data ?? [])
    .map((course) => ({
      id: course.id,
      title: course.title ?? course.goal,
      kind: kindOf(course.kind),
      weeklyMinutes: course.weekly_minutes,
      area: isArea(course.area) ? course.area : null,
      weekMs: byCourse.get(course.id)?.week_ms ?? 0,
      todayMs: byCourse.get(course.id)?.today_ms ?? 0,
    }))
    .sort(
      (a, b) =>
        Number(b.weeklyMinutes !== null) - Number(a.weeklyMinutes !== null) || b.weekMs - a.weekMs,
    );
}

/** Focus time per day over the last 7 days (oldest first, ending today). */
export type FocusWeek = { days: string[]; ms: number[] };

/**
 * Focus time of the last 7 days, per day, counting only the given courses
 * and projects (those shown on the Focus tab; removed courses are left out).
 */
export async function loadFocusWeek(courseIds: readonly string[]): Promise<FocusWeek> {
  const days = lastDays(toIsoDate(new Date()));
  const [year, month, day] = days[0].split('-').map(Number);
  // Midnight of the first day on the device's clock.
  const from = new Date(year, month - 1, day).toISOString();
  const { data, error } = await supabase
    .from('focus_time')
    .select('course_id, started_at, ended_at')
    .gte('started_at', from);
  if (error) throw new Error(error.message);
  const shown = new Set(courseIds);
  return { days, ms: focusByDay((data ?? []).filter((row) => shown.has(row.course_id)), days) };
}

export async function loadFocusProject(courseId: string): Promise<FocusProject> {
  const project = (await loadFocusProjects()).find((p) => p.id === courseId);
  if (!project) throw new Error('Project not found');
  return project;
}

/** Creates a plain project and returns its id. Empty why or target date = none. */
export async function createProject(project: {
  name: string;
  goal: string;
  why: string;
  targetDate: string;
  weeklyMinutes: number | null;
  area: Area | null;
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
      weekly_minutes: project.weeklyMinutes,
      area: project.area,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

/** Changes the timer settings of a course or project; `name` only for projects. */
export async function updateFocusSettings(
  courseId: string,
  change: { name?: string; weeklyMinutes?: number | null },
): Promise<void> {
  const update: { title?: string; weekly_minutes?: number | null } = {};
  if (change.name !== undefined) update.title = change.name.normalize('NFC').trim();
  if (change.weeklyMinutes !== undefined) update.weekly_minutes = change.weeklyMinutes;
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
