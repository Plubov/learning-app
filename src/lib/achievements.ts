/**
 * Achievements: milestones (words learned, streak, lessons, rubies, focus
 * time, lucky answers) unlocked once each, with a ruby reward. The database
 * decides when one is reached (achievement_defs, achievement_measure); the
 * app asks it to unlock reached ones after a session and on Home, and
 * celebrates the new ones (AchievementOverlay).
 */
import { parseKey, type Kind } from '@/lib/achievement-keys';
import { supabase } from '@/lib/supabase';

export type { Kind };

export type Achievement = {
  key: string;
  kind: Kind;
  target: number;
  rubies: number;
  progress: number;
  /** null = not unlocked yet. */
  unlockedAt: string | null;
};

/** A newly unlocked achievement, to celebrate. */
export type Unlocked = { key: string; kind: Kind; target: number; rubies: number };

/** Every achievement with the learner's progress, in the database's order. */
export async function loadAchievements(): Promise<Achievement[]> {
  const { data, error } = await supabase.rpc('achievement_list');
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    key: row.key,
    kind: parseKey(row.key).kind,
    target: row.target,
    rubies: row.rubies,
    progress: row.progress,
    unlockedAt: row.unlocked_at,
  }));
}

type Listener = (unlocked: Unlocked[]) => void;
const listeners = new Set<Listener>();

/** Called with every batch of newly unlocked achievements (the overlay listens). */
export function onUnlocked(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows the celebration for these achievements (also for /dev-preview). */
export function celebrate(unlocked: Unlocked[]): void {
  listeners.forEach((listener) => listener(unlocked));
}

/**
 * Unlocks every reached achievement not unlocked yet and tells the
 * listeners about them. Errors are ignored: it is asked again after the
 * next session or visit.
 */
export function checkAchievements(): void {
  Promise.resolve(supabase.rpc('unlock_achievements')).then(
    ({ data }) => {
      const unlocked = (data ?? []).map((row) => ({ ...parseKey(row.key), key: row.key, rubies: row.rubies }));
      if (unlocked.length > 0) celebrate(unlocked);
    },
    () => {},
  );
}
