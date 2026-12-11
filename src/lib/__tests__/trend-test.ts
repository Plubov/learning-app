import { chartPoints, chartY, focusByDay, lastDays, smoothPath, valuesByDay } from '@/lib/trend';

describe('lastDays', () => {
  it('gives 7 dates ending today, oldest first', () => {
    expect(lastDays('2026-12-11')).toEqual([
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
    ]);
  });

  it('crosses month and year ends', () => {
    expect(lastDays('2027-01-02', 3)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
  });
});

describe('valuesByDay', () => {
  it('fills missing days with 0 and adds rows of the same day', () => {
    const rows = [
      { date: '2026-12-10', n: 4 },
      { date: '2026-12-11', n: 1 },
      { date: '2026-12-11', n: 2 },
      { date: '2026-11-01', n: 99 },
    ];
    expect(valuesByDay(rows, ['2026-12-09', '2026-12-10', '2026-12-11'], (r) => r.n)).toEqual([0, 4, 3]);
  });
});

describe('focusByDay', () => {
  it('counts each stretch on the local day it started', () => {
    const start = new Date(2026, 11, 10, 9, 0); // 10 Dec, 9:00 local time
    const end = new Date(2026, 11, 10, 9, 30);
    const late = new Date(2026, 11, 10, 23, 50);
    const afterMidnight = new Date(2026, 11, 11, 0, 20);
    const stretches = [
      { started_at: start.toISOString(), ended_at: end.toISOString() },
      { started_at: late.toISOString(), ended_at: afterMidnight.toISOString() },
    ];
    expect(focusByDay(stretches, ['2026-12-10', '2026-12-11'])).toEqual([60 * 60_000, 0]);
  });
});

describe('chartPoints', () => {
  it('spreads the points over the width and puts the largest value at the top', () => {
    const points = chartPoints([0, 5, 10], 120, 60, 10);
    expect(points.map((p) => p.x)).toEqual([10, 60, 110]);
    expect(points.map((p) => p.y)).toEqual([50, 30, 10]);
  });

  it('draws a flat line at the bottom when everything is 0', () => {
    expect(chartPoints([0, 0, 0], 100, 50, 5).map((p) => p.y)).toEqual([45, 45, 45]);
  });

  it('scales to a goal above the values', () => {
    expect(chartPoints([10], 100, 60, 10, 20)).toEqual([{ x: 50, y: 30 }]);
    expect(chartY(20, [10], 60, 10, 20)).toBe(10);
  });
});

describe('smoothPath', () => {
  it('starts at the first point and ends at the last', () => {
    const path = smoothPath([
      { x: 0, y: 10 },
      { x: 10, y: 0 },
    ]);
    expect(path).toBe('M0,10 C5,10 5,0 10,0');
  });

  it('is empty without points', () => {
    expect(smoothPath([])).toBe('');
  });
});
