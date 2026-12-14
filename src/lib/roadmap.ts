/**
 * Project roadmaps: pure rules about milestones, activities and their time
 * (no database access, so they can be unit tested). See "Focus: projects"
 * in docs/SPEC.md.
 */

/** A milestone of a plain project's roadmap. */
export type Milestone = {
  id: string;
  position: number;
  title: string;
  dueDate: string | null;
  reachedAt: string | null;
};

/** Something concrete to do, in a milestone (projects) or a stage (courses). */
export type Activity = {
  id: string;
  milestoneId: string | null;
  stage: number | null;
  position: number;
  title: string;
  estimateMinutes: number | null;
  doneAt: string | null;
};

/** At most this many milestones per project. */
export const MAX_MILESTONES = 7;

/** The choices for an activity's estimate, in minutes (null = none). */
export const ESTIMATES = [null, 15, 30, 60, 120, 240, 480] as const;

/** The milestone to work on now: the first one not reached; null when all are. */
export function currentMilestone(milestones: readonly Milestone[]): Milestone | null {
  return byPosition(milestones).find((m) => m.reachedAt === null) ?? null;
}

/** The activities of one milestone or stage, open ones first, each group in order. */
export function activitiesIn(
  activities: readonly Activity[],
  where: { milestoneId: string } | { stage: number },
): Activity[] {
  const inside = activities.filter((a) =>
    'milestoneId' in where ? a.milestoneId === where.milestoneId : a.stage === where.stage,
  );
  const sorted = byPosition(inside);
  return [...sorted.filter((a) => a.doneAt === null), ...sorted.filter((a) => a.doneAt !== null)];
}

/** The position for a new entry at the end of a list. */
export function nextPosition(entries: readonly { position: number }[]): number {
  return entries.reduce((max, entry) => Math.max(max, entry.position + 1), 0);
}

/** Time spent per activity in milliseconds, from focus time rows. */
export function timeByActivity(
  rows: readonly { activity_id: string | null; started_at: string; ended_at: string }[],
): Map<string, number> {
  return timeBy(rows, (row) => row.activity_id);
}

/** Time booked directly on each milestone (not through its activities), in milliseconds. */
export function timeByMilestone(
  rows: readonly { milestone_id: string | null; started_at: string; ended_at: string }[],
): Map<string, number> {
  return timeBy(rows, (row) => row.milestone_id);
}

function timeBy<Row extends { started_at: string; ended_at: string }>(
  rows: readonly Row[],
  keyOf: (row: Row) => string | null,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const key = keyOf(row);
    if (!key) continue;
    const ms = Date.parse(row.ended_at) - Date.parse(row.started_at);
    if (ms > 0) totals.set(key, (totals.get(key) ?? 0) + ms);
  }
  return totals;
}

/**
 * The stage of a course to work on now: the first one with a lesson not
 * finished; the last stage when all are finished.
 */
export function currentStage(
  stageCount: number,
  lessons: readonly { stage: number; completed: boolean }[],
): number {
  const last = Math.max(0, stageCount - 1);
  for (let stage = 0; stage < stageCount; stage++) {
    if (lessons.some((l) => Math.min(l.stage, last) === stage && !l.completed)) return stage;
  }
  return last;
}

/** What the timer's time can be booked on. */
export type TimerChoice =
  { kind: 'activity'; activity: Activity } | { kind: 'milestone'; milestone: Milestone };

/**
 * What to offer when the timer starts, in roadmap order: the open
 * activities, and milestones that have no activities at all (only then can
 * a milestone itself be worked on). Reached milestones are left out.
 */
export function timerChoices(
  activities: readonly Activity[],
  milestones: readonly Milestone[],
): TimerChoice[] {
  const milestoneAt = new Map(milestones.map((m) => [m.id, m]));
  const withActivities = new Set(activities.map((a) => a.milestoneId));
  const entries: { rank: number; position: number; choice: TimerChoice }[] = [
    ...activities
      .filter((a) => a.doneAt === null && !(a.milestoneId && milestoneAt.get(a.milestoneId)?.reachedAt))
      .map((activity) => ({
        rank:
          activity.milestoneId !== null
            ? (milestoneAt.get(activity.milestoneId)?.position ?? Infinity)
            : (activity.stage ?? Infinity),
        position: activity.position,
        choice: { kind: 'activity', activity } as const,
      })),
    ...milestones
      .filter((m) => m.reachedAt === null && !withActivities.has(m.id))
      .map((milestone) => ({
        rank: milestone.position,
        position: -1,
        choice: { kind: 'milestone', milestone } as const,
      })),
  ];
  return entries.sort((a, b) => a.rank - b.rank || a.position - b.position).map((entry) => entry.choice);
}

/**
 * Whether marking this activity done finishes its milestone: every other
 * activity of the milestone is done. Always false outside a milestone.
 */
export function finishesMilestone(activities: readonly Activity[], activity: Activity): boolean {
  if (activity.milestoneId === null) return false;
  return activities.every(
    (a) => a.id === activity.id || a.milestoneId !== activity.milestoneId || a.doneAt !== null,
  );
}

/** A title as stored: NFC, trimmed, at most 200 characters; null when empty. */
export function cleanTitle(text: string): string | null {
  const title = text.normalize('NFC').trim().slice(0, 200);
  return title === '' ? null : title;
}

function byPosition<T extends { position: number }>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => a.position - b.position);
}
