import { failedPercent, groupCosts, kindOfTask, money, type UsageRow } from '@/lib/ai-costs';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const row = (change: Partial<UsageRow>): UsageRow => ({
  model: 'a',
  task: 'chat',
  calls: 1,
  failed: 0,
  cost: 0,
  unpriced: 0,
  lastError: null,
  lastErrorAt: null,
  ...change,
});

describe('groupCosts', () => {
  const rows = [
    row({ model: 'a', task: 'prepare_lesson', calls: 10, cost: 0.2 }),
    row({ model: 'b', task: 'plan_course', calls: 2, cost: 0.6, failed: 1, lastError: 'timeout', lastErrorAt: '2027-01-01T10:00:00Z' }),
    row({ model: 'a', task: 'preload_lesson', calls: 6, unpriced: 6, failed: 2, lastError: 'cut off', lastErrorAt: '2026-12-30T10:00:00Z' }),
    row({ model: 'b', task: 'chat', calls: 1, cost: 0.2, failed: 1, lastError: 'old', lastErrorAt: '2026-12-01T10:00:00Z' }),
  ];

  it('adds up per model, the most expensive first', () => {
    const [b, a] = groupCosts(rows, (r) => r.model);
    expect(b).toMatchObject({ key: 'b', calls: 3, failed: 2, lastError: 'timeout' });
    expect(b.cost).toBeCloseTo(0.8);
    expect(b.share).toBeCloseTo(0.8);
    // Calls without a price do not pull the average down.
    expect(a).toMatchObject({ key: 'a', calls: 16, unpriced: 6, lastError: 'cut off' });
    expect(a.avgCost).toBeCloseTo(0.02);
  });

  it('adds up per kind of work', () => {
    const groups = groupCosts(rows, (r) => kindOfTask(r.task));
    expect(groups.map((g) => g.key)).toEqual(['plan', 'lessons', 'chat']);
  });

  it('has no average without a known price', () => {
    expect(groupCosts([row({ unpriced: 1 })], (r) => r.model)[0]).toMatchObject({ avgCost: null, share: 0 });
  });
});

it('shows a task it does not know as other', () => {
  expect(kindOfTask('something_new')).toBe('other');
});

it('never shows failures as 0 %', () => {
  expect(failedPercent({ calls: 1000, failed: 1 })).toBe(1);
  expect(failedPercent({ calls: 4, failed: 1 })).toBe(25);
  expect(failedPercent({ calls: 4, failed: 0 })).toBe(0);
});

it('writes amounts readably', () => {
  expect([2.871, 0.22, 0.0016, 0.00001, 0].map(money)).toEqual(['$2.87', '22.0 ¢', '0.16 ¢', '< 0.01 ¢', '0 ¢']);
});
