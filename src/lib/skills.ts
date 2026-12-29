/**
 * The areas of a course (Vocabulary, Past tense, ...), the axes of its
 * spider chart. Pure functions; loading and saving is in courses.ts.
 */
import { average } from '@/lib/proficiency';

/** As save_course_skills and SKILL_LIMITS on the server. */
export const MIN_SKILLS = 3;
export const MAX_SKILLS = 8;
export const SKILL_NAME_MAX = 40;

/** An area in the editor; `id` is null until it is saved. */
export type SkillDraft = { id: string | null; name: string };

export type SkillValue = {
  id: string;
  name: string;
  /** How well its items are known on average, 0 to 1. */
  score: number;
  /** How many items it has so far. */
  items: number;
};

/** Each area with the average proficiency of its items (0 without items). */
export function skillValues(
  skills: readonly { id: string; name: string }[],
  items: readonly { id: string; skillId: string | null }[],
  proficiency: Readonly<Record<string, number>>,
): SkillValue[] {
  return skills.map(({ id, name }) => {
    const own = items.filter((item) => item.skillId === id);
    return { id, name, score: average(own.map((item) => proficiency[item.id] ?? 0)), items: own.length };
  });
}

/** The list as it is saved: names cleaned (NFC, trimmed), empty rows left out. */
export function cleanSkills(drafts: readonly SkillDraft[]): SkillDraft[] {
  return drafts
    .map(({ id, name }) => ({ id, name: name.normalize('NFC').trim().replace(/\s+/g, ' ') }))
    .filter(({ name }) => name !== '');
}

/** What keeps the list from being saved, or null. */
export function skillsProblem(drafts: readonly SkillDraft[]): 'few' | 'many' | 'same' | null {
  const names = cleanSkills(drafts).map(({ name }) => name.toLowerCase());
  if (names.length < MIN_SKILLS) return 'few';
  if (names.length > MAX_SKILLS) return 'many';
  return new Set(names).size < names.length ? 'same' : null;
}
