import { gymItems } from '@/lib/gym';

const item = (id: string, proficiency: number, practised = true) => ({ id, proficiency, practised });

describe('gymItems', () => {
  it('takes the weakest practised items first', () => {
    const chosen = gymItems([item('a', 0.9), item('b', 0.2), item('c', 0.5)], 2);
    expect(chosen.map((i) => i.id)).toEqual(['b', 'c']);
  });

  it('fills up with items not practised yet, in the order given', () => {
    const chosen = gymItems([item('new1', 0, false), item('a', 0.7), item('new2', 0, false)], 3);
    expect(chosen.map((i) => i.id)).toEqual(['a', 'new1', 'new2']);
  });

  it('does not count a never-practised item as a weakness before a practised one', () => {
    const chosen = gymItems([item('new', 0, false), item('strong', 0.95)], 1);
    expect(chosen.map((i) => i.id)).toEqual(['strong']);
  });

  it('returns nothing for a course without items', () => {
    expect(gymItems([])).toEqual([]);
  });
});
