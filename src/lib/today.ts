/**
 * The Today list of the Focus tab: pure rules (no database access, so they
 * can be unit tested). See "Focus: projects" in docs/SPEC.md. Dates are
 * "YYYY-MM-DD" on the device's clock.
 */

/** At most this many entries on one day's list. */
export const MAX_TODAY = 5;

/** An entry on the list: an activity, or the next lesson of a course. */
export type TodayEntry =
  | {
      kind: 'activity';
      id: string;
      courseId: string;
      project: string;
      title: string;
      done: boolean;
      plannedFor: string;
    }
  | {
      kind: 'lesson';
      /** The course's id; a course has one lesson entry at most. */
      id: string;
      courseId: string;
      project: string;
      /** The next lesson to do; null when the course is finished. */
      lessonId: string | null;
      title: string;
      /** A lesson of the course was finished on or after the day it was planned for. */
      done: boolean;
      plannedFor: string;
    };

/** The entries planned for `today`, open ones first, each group in list order. */
export function todayList(entries: readonly TodayEntry[], today: string): TodayEntry[] {
  const planned = entries.filter((e) => e.plannedFor === today);
  return [...planned.filter((e) => !e.done), ...planned.filter((e) => e.done)];
}

/**
 * Open entries planned for an earlier day, to offer again: the latest
 * planned day first. Only the last 7 days count; older plans are forgotten.
 */
export function leftOver(entries: readonly TodayEntry[], today: string): TodayEntry[] {
  const weekAgo = shiftDate(today, -7);
  return entries
    .filter((e) => !e.done && e.plannedFor < today && e.plannedFor >= weekAgo)
    .sort((a, b) => (a.plannedFor < b.plannedFor ? 1 : a.plannedFor > b.plannedFor ? -1 : 0));
}

/** How many of a list are done, for "2 of 4 done". */
export function doneCount(entries: readonly TodayEntry[]): number {
  return entries.filter((e) => e.done).length;
}

/** Whether a lesson finished at `completedAt` (ISO time) counts for a plan of `plannedFor`. */
export function finishedSince(completedAt: string | null, plannedFor: string): boolean {
  if (!completedAt) return false;
  const [year, month, day] = plannedFor.split('-').map(Number);
  // Midnight of the planned day on the device's clock.
  return Date.parse(completedAt) >= new Date(year, month - 1, day).getTime();
}

/**
 * Toggles one entry in a plan being made: added when there is room,
 * removed when it is in already. Returns the plan unchanged when full.
 */
export function togglePlanned(chosen: readonly string[], key: string): string[] {
  if (chosen.includes(key)) return chosen.filter((k) => k !== key);
  if (chosen.length >= MAX_TODAY) return [...chosen];
  return [...chosen, key];
}

/** The key of an entry in a plan ("activity:<id>" or "lesson:<course id>"). */
export function entryKey(entry: { kind: 'activity' | 'lesson'; id: string }): string {
  return `${entry.kind}:${entry.id}`;
}

function shiftDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}
