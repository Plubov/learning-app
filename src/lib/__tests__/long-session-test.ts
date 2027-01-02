import { finalTest, FINAL_QUESTIONS, itemsIn, nextRound, withoutTest, type RoundKind } from '@/lib/long-session';
import type { FlowPage } from '@/lib/lesson-flow';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const MIN = 60_000;
const all = { cards: true, lesson: true, weak: true, talk: true, again: true };
const none = { cards: false, lesson: false, weak: false, talk: false, again: false };

/** Runs a session whose rounds all take `roundMinutes`. */
function run(minutes: number, roundMinutes: number, available = all): RoundKind[] {
  const done: RoundKind[] = [];
  for (let i = 0; i < 50; i++) {
    const next = nextRound({ minutes, elapsedMs: i * roundMinutes * MIN, done, available });
    if (next === null) return done;
    done.push(next);
  }
  throw new Error('the session never ends');
}

describe('nextRound', () => {
  it('goes through the kinds and ends with the test when the time is used up', () => {
    expect(run(25, 7)).toEqual(['cards', 'lesson', 'weak', 'test']);
    expect(run(45, 7)).toEqual(['cards', 'lesson', 'weak', 'talk', 'again', 'cards', 'test']);
  });

  it('has at most one new lesson in a short session and two in a long one', () => {
    const count = (rounds: RoundKind[]) => rounds.filter((kind) => kind === 'lesson').length;
    expect(count(run(25, 2))).toBe(1);
    expect(count(run(60, 2))).toBe(2);
  });

  it('never repeats a kind directly while there is another', () => {
    const rounds = run(60, 4, { ...none, weak: true, talk: true });
    rounds.slice(1).forEach((kind, i) => expect(kind).not.toBe(rounds[i]));
  });

  it('repeats the only kind there is', () => {
    expect(run(25, 7, { ...none, again: true })).toEqual(['again', 'again', 'again', 'test']);
  });

  it('ends with the test when nothing is left, and at once when there was never anything', () => {
    expect(nextRound({ minutes: 60, elapsedMs: 8 * MIN, done: ['cards'], available: none })).toBe('test');
    expect(nextRound({ minutes: 60, elapsedMs: 0, done: [], available: none })).toBeNull();
  });
});

const item = (n: number, practised = true) => ({
  id: `i${n}`,
  kind: 'word',
  term: `t${n}`,
  meaning: `m${n}`,
  notes: null,
  proficiency: n / 20,
  lessonId: 'L1',
  practised,
});

describe('finalTest', () => {
  const items = Array.from({ length: 20 }, (_, n) => item(n));

  it('asks one question per item, about this session first', () => {
    const seen = new Set(['i3', 'i17', 'i9']);
    const pages = finalTest({ items, questions: [], targetLang: 'ko' }, seen, () => 0.4);
    expect(pages[0]).toEqual({ kind: 'phase', phase: 'test' });
    const ids = itemsIn(pages);
    expect(ids).toHaveLength(FINAL_QUESTIONS);
    expect(ids).toEqual(expect.arrayContaining([...seen]));
    expect(pages.slice(1).every((p) => p.kind === 'exercise' && p.test && p.exercise.kind !== 'match')).toBe(true);
  });

  it('leaves out items never practised, unless this session had them', () => {
    const fresh = [item(0, false), item(1, false), ...items.slice(2, 8)];
    const ids = itemsIn(finalTest({ items: fresh, questions: [], targetLang: null }, new Set(['i1']), () => 0.4));
    expect(ids).toContain('i1');
    expect(ids).not.toContain('i0');
  });

  it('is empty when there is too little to ask', () => {
    expect(finalTest({ items: [item(0)], questions: [], targetLang: null }, new Set())).toEqual([]);
  });
});

it('cuts a lesson’s own test', () => {
  const pages: FlowPage[] = [
    { kind: 'phase', phase: 'practice' },
    { kind: 'recap', keyPoints: [] },
    { kind: 'phase', phase: 'test' },
    { kind: 'recap', keyPoints: [] },
  ];
  expect(withoutTest(pages)).toHaveLength(2);
  expect(withoutTest(pages.slice(0, 2))).toHaveLength(2);
});
