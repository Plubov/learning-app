/**
 * Loads and saves project goals, milestones and activities. The rules are in
 * roadmap.ts; this file only talks to the database.
 */
import {
  cleanTitle,
  nextPosition,
  timeByActivity,
  timeByMilestone,
  type Activity,
  type Milestone,
} from '@/lib/roadmap';
import { supabase } from '@/lib/supabase';

/** A plain project with its goal, roadmap and activities. */
export type ProjectPlan = {
  id: string;
  title: string;
  goal: string;
  why: string | null;
  targetDate: string | null;
  milestones: Milestone[];
  activities: Activity[];
  /** Focus time per activity, in milliseconds. */
  spentMs: Map<string, number>;
  /** Focus time booked on a milestone itself (not on its activities). */
  milestoneSpentMs: Map<string, number>;
};

type ActivityRow = {
  id: string;
  milestone_id: string | null;
  stage: number | null;
  position: number;
  title: string;
  estimate_minutes: number | null;
  done_at: string | null;
};

const ACTIVITY_COLUMNS = 'id, milestone_id, stage, position, title, estimate_minutes, done_at';

function toActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    milestoneId: row.milestone_id,
    stage: row.stage,
    position: row.position,
    title: row.title,
    estimateMinutes: row.estimate_minutes,
    doneAt: row.done_at,
  };
}

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** The activities of a project or course and the time spent on each. */
export async function loadActivities(
  courseId: string,
): Promise<{ activities: Activity[]; spentMs: Map<string, number>; milestoneSpentMs: Map<string, number> }> {
  const [activities, time] = await Promise.all([
    supabase.from('activities').select(ACTIVITY_COLUMNS).eq('course_id', courseId),
    supabase
      .from('focus_time')
      .select('activity_id, milestone_id, started_at, ended_at')
      .eq('course_id', courseId)
      .or('activity_id.not.is.null,milestone_id.not.is.null'),
  ]);
  fail(activities.error ?? time.error);
  return {
    activities: (activities.data ?? []).map(toActivity),
    spentMs: timeByActivity(time.data ?? []),
    milestoneSpentMs: timeByMilestone(time.data ?? []),
  };
}

export async function loadProjectPlan(courseId: string): Promise<ProjectPlan> {
  const [course, milestones, rest] = await Promise.all([
    supabase.from('courses').select('id, title, goal, why, target_date').eq('id', courseId).single(),
    loadMilestones(courseId),
    loadActivities(courseId),
  ]);
  fail(course.error);
  if (!course.data) throw new Error('Project not found');
  return {
    id: course.data.id,
    title: course.data.title ?? course.data.goal,
    goal: course.data.goal,
    why: course.data.why,
    targetDate: course.data.target_date,
    milestones,
    ...rest,
  };
}

/** The milestones of a project (none for a course). */
export async function loadMilestones(courseId: string): Promise<Milestone[]> {
  const { data, error } = await supabase
    .from('milestones')
    .select('id, position, title, due_date, reached_at')
    .eq('course_id', courseId);
  fail(error);
  return (data ?? []).map((m) => ({
    id: m.id,
    position: m.position,
    title: m.title,
    dueDate: m.due_date,
    reachedAt: m.reached_at,
  }));
}

/** Saves a project's goal, why and target date (empty why or date = none). */
export async function saveProjectGoal(
  courseId: string,
  change: { goal: string; why: string; targetDate: string },
): Promise<void> {
  const why = change.why.normalize('NFC').trim();
  const { error } = await supabase
    .from('courses')
    .update({
      goal: change.goal.normalize('NFC').trim(),
      why: why === '' ? null : why,
      target_date: change.targetDate.trim() === '' ? null : change.targetDate.trim(),
    })
    .eq('id', courseId)
    .eq('kind', 'project');
  fail(error);
}

export async function addMilestone(
  courseId: string,
  title: string,
  after: readonly Milestone[],
): Promise<void> {
  const clean = cleanTitle(title);
  if (!clean) return;
  const { error } = await supabase
    .from('milestones')
    .insert({ course_id: courseId, title: clean, position: nextPosition(after) });
  fail(error);
}

export async function loadMilestone(milestoneId: string): Promise<Milestone & { courseId: string }> {
  const { data, error } = await supabase
    .from('milestones')
    .select('id, course_id, position, title, due_date, reached_at')
    .eq('id', milestoneId)
    .single();
  fail(error);
  if (!data) throw new Error('Milestone not found');
  return {
    id: data.id,
    courseId: data.course_id,
    position: data.position,
    title: data.title,
    dueDate: data.due_date,
    reachedAt: data.reached_at,
  };
}

export async function updateMilestone(
  milestoneId: string,
  change: { title?: string; dueDate?: string | null; reached?: boolean },
): Promise<void> {
  const update: { title?: string; due_date?: string | null; reached_at?: string | null } = {};
  if (change.title !== undefined) {
    const clean = cleanTitle(change.title);
    if (!clean) return;
    update.title = clean;
  }
  if (change.dueDate !== undefined) update.due_date = change.dueDate;
  if (change.reached !== undefined) update.reached_at = change.reached ? new Date().toISOString() : null;
  const { error } = await supabase.from('milestones').update(update).eq('id', milestoneId);
  fail(error);
}

/** Deletes a milestone and its activities. */
export async function deleteMilestone(milestoneId: string): Promise<void> {
  const { error } = await supabase.from('milestones').delete().eq('id', milestoneId);
  fail(error);
}

/** Adds an activity at the end of a milestone (projects) or stage (courses). */
export async function addActivity(
  courseId: string,
  where: { milestoneId: string } | { stage: number },
  title: string,
  after: readonly Activity[],
): Promise<void> {
  const clean = cleanTitle(title);
  if (!clean) return;
  const { error } = await supabase.from('activities').insert({
    course_id: courseId,
    title: clean,
    position: nextPosition(after),
    ...('milestoneId' in where ? { milestone_id: where.milestoneId } : { stage: where.stage }),
  });
  fail(error);
}

/** Adds several milestones at the end of the roadmap, in order (suggestions kept by the learner). */
export async function addMilestones(
  courseId: string,
  titles: readonly string[],
  after: readonly Milestone[],
): Promise<void> {
  const first = nextPosition(after);
  const rows = titles
    .map(cleanTitle)
    .filter((title): title is string => title !== null)
    .map((title, i) => ({ course_id: courseId, title, position: first + i }));
  if (rows.length === 0) return;
  const { error } = await supabase.from('milestones').insert(rows);
  fail(error);
}

/** Adds several activities at the end of a milestone or stage, in order, with their estimates. */
export async function addActivities(
  courseId: string,
  where: { milestoneId: string } | { stage: number },
  entries: readonly { title: string; estimateMinutes: number | null }[],
  after: readonly Activity[],
): Promise<void> {
  const first = nextPosition(after);
  const place = 'milestoneId' in where ? { milestone_id: where.milestoneId } : { stage: where.stage };
  const rows = entries.flatMap((entry, i) => {
    const title = cleanTitle(entry.title);
    return title
      ? [
          {
            course_id: courseId,
            title,
            estimate_minutes: entry.estimateMinutes,
            position: first + i,
            ...place,
          },
        ]
      : [];
  });
  if (rows.length === 0) return;
  const { error } = await supabase.from('activities').insert(rows);
  fail(error);
}

export async function loadActivity(
  activityId: string,
): Promise<Activity & { courseId: string; spentMs: number }> {
  const [activity, time] = await Promise.all([
    supabase.from('activities').select(`course_id, ${ACTIVITY_COLUMNS}`).eq('id', activityId).single(),
    supabase.from('focus_time').select('activity_id, started_at, ended_at').eq('activity_id', activityId),
  ]);
  fail(activity.error ?? time.error);
  if (!activity.data) throw new Error('Activity not found');
  return {
    ...toActivity(activity.data),
    courseId: activity.data.course_id,
    spentMs: timeByActivity(time.data ?? []).get(activityId) ?? 0,
  };
}

export async function updateActivity(
  activityId: string,
  change: { title?: string; estimateMinutes?: number | null; done?: boolean; milestoneId?: string },
): Promise<void> {
  const update: {
    title?: string;
    estimate_minutes?: number | null;
    done_at?: string | null;
    milestone_id?: string;
  } = {};
  if (change.title !== undefined) {
    const clean = cleanTitle(change.title);
    if (!clean) return;
    update.title = clean;
  }
  if (change.estimateMinutes !== undefined) update.estimate_minutes = change.estimateMinutes;
  if (change.done !== undefined) update.done_at = change.done ? new Date().toISOString() : null;
  if (change.milestoneId !== undefined) update.milestone_id = change.milestoneId;
  const { error } = await supabase.from('activities').update(update).eq('id', activityId);
  fail(error);
}

/** Deletes an activity; time booked on it stays with the project. */
export async function deleteActivity(activityId: string): Promise<void> {
  const { error } = await supabase.from('activities').delete().eq('id', activityId);
  fail(error);
}
