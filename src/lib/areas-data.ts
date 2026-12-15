import { isArea, type Area } from '@/lib/areas';
import { supabase } from '@/lib/supabase';

/** The learner's 5 areas, or null when they have not chosen yet. */
export async function loadChosenAreas(): Promise<Area[] | null> {
  const { data, error } = await supabase.from('profiles').select('areas').single();
  if (error) throw new Error(error.message);
  const areas = data.areas?.filter(isArea) ?? [];
  return areas.length > 0 ? areas : null;
}

/** Saves the learner's 5 areas (the database checks there are 5 different ones). */
export async function saveChosenAreas(areas: readonly Area[]): Promise<void> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error('Not signed in');
  const { error } = await supabase
    .from('profiles')
    .update({ areas: [...areas] })
    .eq('user_id', user.user.id);
  if (error) throw new Error(error.message);
}

/** Sets or clears the area of a project or course. */
export async function setCourseArea(courseId: string, area: Area | null): Promise<void> {
  const { error } = await supabase.from('courses').update({ area }).eq('id', courseId);
  if (error) throw new Error(error.message);
}

/** Sets or clears the area of a deck (only used for decks without a course). */
export async function setDeckArea(deckId: string, area: Area | null): Promise<void> {
  const { error } = await supabase.from('decks').update({ area }).eq('id', deckId);
  if (error) throw new Error(error.message);
}

export type AreaValue = { area: Area; ms: number; milestones: number };

export type AreaChart = {
  /** The learner's 5 areas in their order, with time and milestones. */
  values: AreaValue[];
  /** Projects and courses without one of the 5 areas (not on the chart). */
  outside: number;
};

/** How far back the chart looks. */
export const AREA_CHART_DAYS = 30;

/**
 * The spider chart of the statistics page: time and milestones per chosen
 * area over the last 30 days. Null when no areas are chosen yet.
 */
export async function loadAreaChart(now: Date = new Date()): Promise<AreaChart | null> {
  const chosen = await loadChosenAreas();
  if (!chosen) return null;
  const since = new Date(now.getTime() - AREA_CHART_DAYS * 24 * 60 * 60 * 1000);
  const [stats, courses] = await Promise.all([
    supabase.rpc('area_stats', { p_since: since.toISOString() }),
    supabase.from('courses').select('area').is('removed_at', null),
  ]);
  if (stats.error) throw new Error(stats.error.message);
  if (courses.error) throw new Error(courses.error.message);
  const byArea = new Map(
    stats.data.filter((row) => isArea(row.area)).map((row) => [row.area as Area, row]),
  );
  return {
    values: chosen.map((area) => ({
      area,
      ms: Number(byArea.get(area)?.time_ms ?? 0),
      milestones: Number(byArea.get(area)?.milestones ?? 0),
    })),
    outside: courses.data.filter((c) => !isArea(c.area) || !chosen.includes(c.area)).length,
  };
}
