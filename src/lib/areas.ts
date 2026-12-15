import type { TextKey } from '@/lib/i18n';

/**
 * The areas of life (see "Areas of life" in SPEC.md). The same list is in
 * the database as `life_areas()`; a project, course or deck belongs to at
 * most one, and each learner works on 5 of them.
 */
export const AREAS = [
  'university',
  'languages',
  'health',
  'fitness',
  'business',
  'career',
  'finance',
  'creativity',
  'relationships',
  'growth',
] as const;

export type Area = (typeof AREAS)[number];

/** How many areas a learner picks: the axes of the spider chart. */
export const AREA_COUNT = 5;

export const AREA_ICONS: Record<Area, string> = {
  university: '🎓',
  languages: '🗣️',
  health: '🍎',
  fitness: '💪',
  business: '💼',
  career: '🚀',
  finance: '💰',
  creativity: '🎨',
  relationships: '❤️',
  growth: '🌱',
};

export function areaLabelKey(area: Area): TextKey {
  return `area.${area}`;
}

export function isArea(value: unknown): value is Area {
  return typeof value === 'string' && (AREAS as readonly string[]).includes(value);
}

/**
 * Picking areas on the choice page: tapping a chosen area removes it, an
 * open one is added while fewer than 5 are chosen (else nothing happens).
 */
export function toggleArea(chosen: readonly Area[], area: Area): Area[] {
  if (chosen.includes(area)) return chosen.filter((a) => a !== area);
  if (chosen.length >= AREA_COUNT) return [...chosen];
  return [...chosen, area];
}

/**
 * The areas offered for a project, course or deck: the learner's 5, and
 * its current area too if that is no longer among them (so it can be kept).
 */
export function pickerAreas(chosen: readonly Area[], current: Area | null): Area[] {
  return current && !chosen.includes(current) ? [...chosen, current] : [...chosen];
}
