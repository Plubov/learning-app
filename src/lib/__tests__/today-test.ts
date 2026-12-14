import {
  doneCount,
  entryKey,
  finishedSince,
  leftOver,
  MAX_TODAY,
  todayList,
  togglePlanned,
  type TodayEntry,
} from '@/lib/today';

const activity = (id: string, plannedFor: string, done = false): TodayEntry => ({
  kind: 'activity',
  id,
  courseId: 'c',
  project: 'Thesis',
  title: id,
  done,
  plannedFor,
});

describe('todayList', () => {
  it('keeps today’s entries, open ones first', () => {
    const list = todayList(
      [activity('done', '2026-12-14', true), activity('open', '2026-12-14'), activity('old', '2026-12-13')],
      '2026-12-14',
    );
    expect(list.map((e) => e.id)).toEqual(['open', 'done']);
    expect(doneCount(list)).toBe(1);
  });
});

describe('leftOver', () => {
  it('offers open entries of the last 7 days, latest first', () => {
    const entries = [
      activity('two days', '2026-12-12'),
      activity('yesterday', '2026-12-13'),
      activity('done', '2026-12-13', true),
      activity('today', '2026-12-14'),
      activity('too old', '2026-12-01'),
    ];
    expect(leftOver(entries, '2026-12-14').map((e) => e.id)).toEqual(['yesterday', 'two days']);
  });
});

describe('finishedSince', () => {
  it('counts lessons finished on or after the planned day', () => {
    const midnight = new Date(2026, 11, 14).getTime();
    expect(finishedSince(new Date(midnight + 60_000).toISOString(), '2026-12-14')).toBe(true);
    expect(finishedSince(new Date(midnight - 60_000).toISOString(), '2026-12-14')).toBe(false);
    expect(finishedSince(null, '2026-12-14')).toBe(false);
  });
});

describe('togglePlanned', () => {
  it('adds, removes and stops at the limit', () => {
    expect(togglePlanned(['a'], 'b')).toEqual(['a', 'b']);
    expect(togglePlanned(['a', 'b'], 'a')).toEqual(['b']);
    const full = Array.from({ length: MAX_TODAY }, (_, i) => `k${i}`);
    expect(togglePlanned(full, 'new')).toEqual(full);
  });

  it('keys activities and lessons apart', () => {
    expect(entryKey({ kind: 'lesson', id: 'x' })).toBe('lesson:x');
    expect(entryKey({ kind: 'activity', id: 'x' })).toBe('activity:x');
  });
});
