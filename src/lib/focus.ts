/**
 * Focus: pure calculations on time and goals (no database or device
 * access, so they can be unit tested). Times are in milliseconds, dates in
 * "YYYY-MM-DD" form in the device's time zone. Weeks start on Monday.
 *
 * A course or project has a time goal per day or per week, or none. With a
 * weekly goal, today's share is what is still open of the week at the start
 * of today, spread over the days left (today included): a day with less work
 * makes the following days a little longer, a day with more makes them
 * shorter. The app shows what has been achieved against these goals, never
 * what is left.
 */
import { addDays } from '@/lib/streak';

const MINUTE = 60_000;

/** Day of the week, 1 = Monday … 7 = Sunday. */
export function isoWeekday(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0 = Sunday
  return weekday === 0 ? 7 : weekday;
}

/** The Monday of the week the date is in. */
export function weekStart(isoDate: string): string {
  return addDays(isoDate, 1 - isoWeekday(isoDate));
}

/** Days left in the week, today included: 7 on Monday, 1 on Sunday. */
export function daysLeftInWeek(isoDate: string): number {
  return 8 - isoWeekday(isoDate);
}

/**
 * Today's goal in milliseconds; 0 when the week's goal was already reached
 * before today, null when there is no weekly goal.
 * @param weekBeforeTodayMs time worked this week before today
 */
export function todayGoalMs(
  weeklyMinutes: number | null,
  weekBeforeTodayMs: number,
  isoDate: string,
): number | null {
  if (weeklyMinutes === null) return null;
  const open = weeklyMinutes * MINUTE - weekBeforeTodayMs;
  if (open <= 0) return 0;
  // Whole minutes read better ("52 min", not "51 min 25 s").
  return Math.ceil(open / daysLeftInWeek(isoDate) / MINUTE) * MINUTE;
}

/** How long the learner wants to work on a course or project; null = no goal. */
export type TimeGoal = { per: 'day' | 'week'; minutes: number };

/** The goals that hold now, in milliseconds; null where there is none. */
export type GoalTargets = { todayMs: number | null; weekMs: number | null };

/**
 * Today's and this week's target of a goal. A daily goal is the same every
 * day and has no weekly target; a weekly goal gives today its share (0 when
 * the week was already done before today).
 */
export function goalTargets(goal: TimeGoal | null, weekBeforeTodayMs: number, isoDate: string): GoalTargets {
  if (goal === null) return { todayMs: null, weekMs: null };
  if (goal.per === 'day') return { todayMs: goal.minutes * MINUTE, weekMs: null };
  return {
    todayMs: todayGoalMs(goal.minutes, weekBeforeTodayMs, isoDate),
    weekMs: goal.minutes * MINUTE,
  };
}

/** Share of a goal reached, 0..1; 0 without a goal. */
export function share(doneMs: number, goalMs: number | null): number {
  if (goalMs === null || goalMs <= 0) return 0;
  return Math.min(1, Math.max(0, doneMs / goalMs));
}

/** True when going from `beforeMs` to `afterMs` reaches the goal (a celebration). */
export function reached(beforeMs: number, afterMs: number, goalMs: number | null): boolean {
  return goalMs !== null && goalMs > 0 && beforeMs < goalMs && afterMs >= goalMs;
}

/** Session milestones that earn a small celebration: every 25 minutes. */
export const MILESTONE_MS = 25 * MINUTE;

/** The milestone just passed (25 min, 50 min, …) or null. */
export function milestonePassed(beforeMs: number, afterMs: number): number | null {
  const before = Math.floor(beforeMs / MILESTONE_MS);
  const after = Math.floor(afterMs / MILESTONE_MS);
  return after > before && after > 0 ? after * MILESTONE_MS : null;
}

/** "0 min", "25 min", "1 h", "1 h 05 min". Rounded down to whole minutes. */
export function formatDuration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / MINUTE);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${String(rest).padStart(2, '0')} min`;
}

/** The running clock: "4:07", "25:00", "1:02:09". */
export function formatClock(ms: number): string {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Steps, limits and the first suggestion of the goal control, in minutes. */
export const GOAL_STEPS = {
  day: { step: 15, max: 12 * 60, first: 45 },
  week: { step: 30, max: 80 * 60, first: 300 },
} as const;

function fitted(per: TimeGoal['per'], minutes: number): TimeGoal {
  const { step, max } = GOAL_STEPS[per];
  return { per, minutes: Math.min(max, Math.max(step, minutes)) };
}

/** The goal after pressing − or +; it stays within one step and the maximum. */
export function stepGoal(goal: TimeGoal, direction: -1 | 1): TimeGoal {
  return fitted(goal.per, goal.minutes + direction * GOAL_STEPS[goal.per].step);
}

/** The goal after choosing per day, per week or none: about the same amount of work as before. */
export function switchGoal(goal: TimeGoal | null, per: TimeGoal['per'] | 'none'): TimeGoal | null {
  if (per === 'none') return null;
  if (goal === null) return { per, minutes: GOAL_STEPS[per].first };
  if (goal.per === per) return goal;
  const { step } = GOAL_STEPS[per];
  const same = per === 'week' ? goal.minutes * 7 : goal.minutes / 7;
  return fitted(per, Math.round(same / step) * step);
}

/**
 * Being away from the timer (another tab or app, the phone on standby)
 * does not pause it. Back after more than this, the learner is asked
 * whether they were working; shorter absences just count.
 */
export const ASK_AFTER_AWAY_MS = 2 * MINUTE;

/** Whether coming back after `awayMs` asks "Were you working?". */
export function awayNeedsQuestion(awayMs: number, askingOff: boolean): boolean {
  return !askingOff && awayMs > ASK_AFTER_AWAY_MS;
}

/**
 * A stretch of time cut into pieces of at most `maxMs` (a stored stretch
 * may be at most 6 hours; a phone left on standby overnight is longer).
 */
export function splitStretch(
  start: number,
  end: number,
  maxMs = 60 * MINUTE,
): { start: number; end: number }[] {
  const pieces: { start: number; end: number }[] = [];
  for (let from = start; from < end; from += maxMs)
    pieces.push({ start: from, end: Math.min(end, from + maxMs) });
  return pieces;
}
