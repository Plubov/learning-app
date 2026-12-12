/**
 * Challenges: targets for the day and the week that give extra rubies.
 * The database lists them, works out the progress from what was recorded
 * and checks every claim (see the challenges migration and DATA_MODEL.md);
 * this file loads them, sorts them for the screen and collects a reward.
 */
import type { AppIconName } from '@/components/app-icon';
import type { TextKey } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';

export type Challenge = {
  key: string;
  period: 'day' | 'week';
  /** What has to be reached, in the challenge's unit (minutes for focus). */
  target: number;
  rubies: number;
  /** First day of the current period (YYYY-MM-DD). */
  periodStart: string;
  progress: number;
  claimed: boolean;
};

/** Ready: reached and not yet collected. */
export function isReady(c: Challenge): boolean {
  return !c.claimed && c.progress >= c.target;
}

/** Share of the target reached, 0..1. */
export function share(c: Challenge): number {
  if (c.target <= 0) return 1;
  return Math.min(1, Math.max(0, c.progress / c.target));
}

/**
 * The order on screen: ready to collect first, then the ones under way
 * (furthest along first), then the collected ones; today's before the
 * week's when equal.
 */
export function sortChallenges(list: readonly Challenge[]): Challenge[] {
  const rank = (c: Challenge) => (isReady(c) ? 0 : c.claimed ? 2 : 1);
  return [...list].sort(
    (a, b) =>
      rank(a) - rank(b) || share(b) - share(a) || (a.period === b.period ? 0 : a.period === 'day' ? -1 : 1),
  );
}

/** How the challenges look: title text, icon, and how progress is shown. */
const LOOK: Record<string, { title: TextKey; icon: AppIconName; unit: 'count' | 'minutes' | 'hours' }> = {
  day_goal: { title: 'challenge.day_goal', icon: 'goal', unit: 'count' },
  day_cards: { title: 'challenge.day_cards', icon: 'cards', unit: 'count' },
  day_focus: { title: 'challenge.day_focus', icon: 'focus', unit: 'minutes' },
  week_goals: { title: 'challenge.week_goals', icon: 'goal', unit: 'count' },
  week_rubies: { title: 'challenge.week_rubies', icon: 'ruby', unit: 'count' },
  week_focus: { title: 'challenge.week_focus', icon: 'focus', unit: 'hours' },
};

/** Only challenges this version of the app knows how to show. */
export function isKnown(key: string): boolean {
  return key in LOOK;
}

export function lookOf(c: Challenge) {
  return (
    LOOK[c.key] ?? { title: 'challenge.title' as TextKey, icon: 'challenge' as AppIconName, unit: 'count' }
  );
}

/** The number in the title: the target, in hours for weekly focus. */
export function titleNumber(c: Challenge): number {
  return lookOf(c).unit === 'hours' ? Math.round((c.target / 60) * 10) / 10 : c.target;
}

/** Progress as text, e.g. "12 / 20" or "18 / 25 min" (capped at the target). */
export function progressText(c: Challenge): string {
  const done = Math.min(c.progress, c.target);
  return lookOf(c).unit === 'count' ? `${done} / ${c.target}` : `${done} / ${c.target} min`;
}

export async function loadChallenges(): Promise<Challenge[]> {
  const { data, error } = await supabase.rpc('challenges');
  if (error) throw new Error(error.message);
  return sortChallenges(
    (data ?? [])
      .filter((row) => isKnown(row.key))
      .map((row) => ({
        key: row.key,
        period: row.period === 'week' ? 'week' : 'day',
        target: row.target,
        rubies: row.rubies,
        periodStart: row.period_start,
        progress: row.progress ?? 0,
        claimed: row.claimed,
      })),
  );
}

/** Collects a reached reward; returns the rubies added. */
export async function claimChallenge(key: string): Promise<number> {
  const { data, error } = await supabase.rpc('claim_challenge', { p_challenge: key });
  if (error) throw new Error(error.message);
  return data;
}
