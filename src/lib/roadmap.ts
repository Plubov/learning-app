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
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (!row.activity_id) continue;
    const ms = Date.parse(row.ended_at) - Date.parse(row.started_at);
    if (ms > 0) totals.set(row.activity_id, (totals.get(row.activity_id) ?? 0) + ms);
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

/** A title as stored: NFC, trimmed, at most 200 characters; null when empty. */
export function cleanTitle(text: string): string | null {
  const title = text.normalize('NFC').trim().slice(0, 200);
  return title === '' ? null : title;
}

function byPosition<T extends { position: number }>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => a.position - b.position);
}
