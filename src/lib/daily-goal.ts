/**
 * Loads and changes the daily goals (reviews, points) and the streak. The counting rules are in
 * streak.ts; this file only talks to the database.
 */
import { currentStreak, freezeState, longestStreak, streakLook, toIsoDate, weeklyStreak, type StreakLook } from '@/lib/streak';
import { pendingReviews } from '@/lib/review-outbox';
import { supabase } from '@/lib/supabase';
import { lastDays, valuesByDay } from '@/lib/trend';
import { deviceTimeZone } from '@/lib/time-zone';

export type GoalStatus = {
  /** Reviews per day the learner aims for. */
  goal: number;
  todayReviews: number;
  /** Points per day that count as the day's goal instead of the reviews. */
  pointsGoal: number;
  todayPoints: number;
  /** All rubies (points) ever earned: by answers plus collected challenge rewards. */
  totalPoints: number;
  /** Either goal reached today (reviews or points). */
  metToday: boolean;
  /** Days in a row (daily mode) or weeks in a row (weekly mode). */
  streak: number;
  longest: number;
  /** 'daily': the goal every day; 'weekly': on `weeklyDays` days a week. */
  mode: 'daily' | 'weekly';
  weeklyDays: number;
  /** Weekly mode: days this week with the goal met, and days left in it (today included). */
  thisWeek: number;
  daysLeft: number;
  /** Streak freezes held. */
  freezes: number;
  /** How the flame looks: lit when today is done, on ice when a freeze holds the streak, otherwise empty. */
  look: StreakLook;
  /** Missed days a freeze covered just now (to tell the learner once). */
  frozeNow: string[];
  /** The last 7 days, oldest first, ending today (for the trend in the goal bar). */
  week: { days: string[]; points: number[]; reviews: number[] };
};

export const MIN_DAILY_GOAL = 5;
export const MAX_DAILY_GOAL = 500;
export const MIN_DAILY_POINTS = 20;
export const MAX_DAILY_POINTS = 2000;

/** Enough days for any streak worth showing; also stays under the API's row limit. */
const HISTORY_DAYS = 1000;

export async function loadGoalStatus(): Promise<GoalStatus> {
  const [profile, days, claims, achieved, frozen] = await Promise.all([
    supabase.from('profiles').select('daily_goal, daily_points, streak_mode, weekly_days').single(),
    supabase
      .from('daily_activity')
      .select('local_date, reviews, points, goal_met_at')
      .order('local_date', { ascending: false })
      .limit(HISTORY_DAYS),
    supabase.from('challenge_claims').select('rubies'),
    supabase.from('achievements').select('rubies'),
    supabase.from('streak_freezes').select('local_date'),
  ]);
  const failed = profile.error ?? days.error ?? claims.error ?? achieved.error ?? frozen.error;
  if (failed) throw new Error(failed.message);
  if (!profile.data) throw new Error('Profile not found');

  const rows = days.data ?? [];
  const today = toIsoDate(new Date());
  const todayRow = rows.find((r) => r.local_date === today);
  const week = lastDays(today);
  const byDate = rows.map((r) => ({ ...r, date: r.local_date }));
  const metDates = rows.filter((r) => r.goal_met_at !== null).map((r) => r.local_date);

  // Missed days that freezes cover now are stored first; if that fails
  // (e.g. offline) the streak shows without them and it is tried again.
  const frozenDates = (frozen.data ?? []).map((f) => f.local_date);
  // Reviews made offline may still be on their way: they could complete a
  // day that looks missed, so no freeze is used until they have arrived.
  const waiting = (await pendingReviews()).length > 0;
  const freezes = freezeState(metDates, frozenDates, today);
  let frozeNow: string[] = [];
  if (freezes.toUse.length > 0 && !waiting) {
    const { error } = await supabase
      .from('streak_freezes')
      .insert(freezes.toUse.map((local_date) => ({ local_date })));
    if (!error) {
      frozeNow = freezes.toUse;
      frozenDates.push(...freezes.toUse);
    }
  }
  const counted = [...metDates, ...frozenDates];
  const mode = profile.data.streak_mode === 'weekly' ? 'weekly' : 'daily';
  const weekly = weeklyStreak(counted, today, profile.data.weekly_days);
  const sum = (list: { rubies: number }[] | null) => (list ?? []).reduce((total, c) => total + c.rubies, 0);

  return {
    goal: profile.data.daily_goal,
    todayReviews: todayRow?.reviews ?? 0,
    pointsGoal: profile.data.daily_points,
    todayPoints: todayRow?.points ?? 0,
    totalPoints: rows.reduce((total, r) => total + r.points, 0) + sum(claims.data) + sum(achieved.data),
    metToday: todayRow?.goal_met_at != null,
    streak: mode === 'weekly' ? weekly.streak : currentStreak(counted, today),
    longest: longestStreak(counted),
    mode,
    weeklyDays: profile.data.weekly_days,
    thisWeek: weekly.thisWeek,
    daysLeft: weekly.daysLeft,
    // If storing failed, the freezes meant for those days are still held.
    freezes: frozeNow.length > 0 || freezes.toUse.length === 0 ? freezes.held : freezes.held + freezes.toUse.length,
    frozeNow,
    look: streakLook({
      metToday: todayRow?.goal_met_at != null,
      frozenDates,
      today,
      weekDone: mode === 'weekly' && weekly.thisWeek >= profile.data.weekly_days,
    }),
    week: {
      days: week,
      points: valuesByDay(byDate, week, (r) => r.points),
      reviews: valuesByDay(byDate, week, (r) => r.reviews),
    },
  };
}

/** Switches between a daily and a weekly streak ("N days a week"). */
export async function setStreakMode(mode: 'daily' | 'weekly', weeklyDays?: number): Promise<void> {
  const days = weeklyDays === undefined ? undefined : Math.min(7, Math.max(1, Math.round(weeklyDays)));
  const { error } = await supabase
    .from('profiles')
    .update({ streak_mode: mode, ...(days === undefined ? {} : { weekly_days: days }) })
    .eq('user_id', await currentUserId());
  if (error) throw new Error(error.message);
}

/** Changes the goal from today on; days already finished keep their goal. */
export async function setDailyGoal(goal: number): Promise<void> {
  const clamped = Math.min(MAX_DAILY_GOAL, Math.max(MIN_DAILY_GOAL, Math.round(goal)));
  const { error } = await supabase
    .from('profiles')
    .update({ daily_goal: clamped })
    .eq('user_id', await currentUserId());
  if (error) throw new Error(error.message);
}

/** Changes the points goal from today on; days already finished keep theirs. */
export async function setDailyPoints(points: number): Promise<void> {
  const clamped = Math.min(MAX_DAILY_POINTS, Math.max(MIN_DAILY_POINTS, Math.round(points)));
  const { error } = await supabase
    .from('profiles')
    .update({ daily_points: clamped })
    .eq('user_id', await currentUserId());
  if (error) throw new Error(error.message);
}

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Not logged in');
  return id;
}

/**
 * Stores the device's time zone in the profile when it has changed (e.g. on
 * the first start, or after travelling). Used where the app cannot pass it
 * itself, such as reminders later. Failures are ignored: it is retried on
 * the next start and nothing depends on it right away.
 */
export async function syncTimeZone(): Promise<void> {
  const timeZone = deviceTimeZone();
  await supabase
    .from('profiles')
    .update({ timezone: timeZone })
    .eq('user_id', await currentUserId())
    .neq('timezone', timeZone);
}
