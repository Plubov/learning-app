import {
  validateSortedSkills,
  validateSuggestedSkills,
} from '../../../supabase/functions/_shared/course-schemas';
import { cleanSkills, skillsProblem, skillValues } from '../skills';

const draft = (...names: string[]) => names.map((name) => ({ id: null, name }));

describe('skillValues', () => {
  it('averages the proficiency of each area and leaves out unsorted items', () => {
    const values = skillValues(
      [{ id: 'v', name: 'Vocabulary' }, { id: 'p', name: 'Past tense' }],
      [{ id: '1', skillId: 'v' }, { id: '2', skillId: 'v' }, { id: '3', skillId: null }],
      { 1: 1, 2: 0.5, 3: 1 },
    );
    expect(values).toEqual([
      { id: 'v', name: 'Vocabulary', score: 0.75, items: 2 },
      { id: 'p', name: 'Past tense', score: 0, items: 0 },
    ]);
  });
});

describe('the edited list', () => {
  it('drops empty rows and spare spaces', () => {
    expect(cleanSkills(draft(' Past   tense ', '  '))).toEqual([{ id: null, name: 'Past tense' }]);
  });

  it('needs 3 to 8 different names', () => {
    expect(skillsProblem(draft('a', 'b', ''))).toBe('few');
    expect(skillsProblem(draft(...'abcdefghi'))).toBe('many');
    expect(skillsProblem(draft('a', 'A ', 'c'))).toBe('same');
    expect(skillsProblem(draft('a', 'b', 'c'))).toBeNull();
  });
});

describe('validateSuggestedSkills', () => {
  it('leaves out areas that exist or repeat, and keeps to 8 in all', () => {
    const result = validateSuggestedSkills({ skills: ['particles', 'Verbs', 'verbs', 'Food'] }, ['Particles']);
    expect(result).toEqual({ ok: true, value: { skills: ['Verbs', 'Food'] } });
    const full = validateSuggestedSkills({ skills: ['x', 'y', 'z'] }, [...'abcdef']);
    expect(full).toEqual({ ok: true, value: { skills: ['x', 'y'] } });
  });

  it('rejects too few for a new course', () => {
    expect(validateSuggestedSkills({ skills: ['a', 'b'] }, []).ok).toBe(false);
  });
});

describe('validateSortedSkills', () => {
  it('turns numbers from 1 into indexes; the first area of an item counts', () => {
    const places = [{ item: 1, skill: 2 }, { item: 1, skill: 1 }, { item: 2, skill: 1 }];
    expect(validateSortedSkills({ places }, 2, 2)).toEqual({
      ok: true,
      value: { places: [{ item: 0, skill: 1 }, { item: 1, skill: 0 }] },
    });
  });

  it('rejects unknown numbers and answers that leave out many items', () => {
    expect(validateSortedSkills({ places: [{ item: 1, skill: 3 }] }, 1, 2).ok).toBe(false);
    expect(validateSortedSkills({ places: [{ item: 1, skill: 1 }] }, 5, 2).ok).toBe(false);
  });
});
