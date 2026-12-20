import {
  addDays,
  currentStreak,
  streakLook,
  dayProgress,
  freezeState,
  goalProgress,
  longestStreak,
  toIsoDate,
  weeklyStreak,
} from '@/lib/streak';

describe('toIsoDate', () => {
  test('uses the local calendar date with leading zeros', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toIsoDate(new Date(2026, 10, 13, 0, 1))).toBe('2026-11-13');
  });
});

describe('addDays', () => {
  test('moves across month and year ends', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  test('handles leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });

  test('is not affected by daylight saving changes', () => {
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2026-03-29', -1)).toBe('2026-03-28');
  });
});

describe('currentStreak', () => {
  const today = '2026-11-13';

  test('no days met gives 0', () => {
    expect(currentStreak([], today)).toBe(0);
  });

  test('counts back from today when today is met', () => {
    expect(currentStreak(['2026-11-11', '2026-11-12', '2026-11-13'], today)).toBe(3);
  });

  test('today not met yet: the streak up to yesterday still counts', () => {
    expect(currentStreak(['2026-11-11', '2026-11-12'], today)).toBe(2);
  });

  test('a missed day ends the streak', () => {
    expect(currentStreak(['2026-11-09', '2026-11-10', '2026-11-12', '2026-11-13'], today)).toBe(2);
  });

  test('yesterday missed and today not met gives 0', () => {
    expect(currentStreak(['2026-11-10', '2026-11-11'], today)).toBe(0);
  });

  test('order and duplicates do not matter', () => {
    expect(currentStreak(['2026-11-13', '2026-11-12', '2026-11-12'], today)).toBe(2);
  });

  test('continues across a month end', () => {
    expect(currentStreak(['2026-11-30', '2026-12-01'], '2026-12-01')).toBe(2);
  });
});

describe('longestStreak', () => {
  test('no days gives 0', () => {
    expect(longestStreak([])).toBe(0);
  });

  test('finds the longest run anywhere in the history', () => {
    expect(
      longestStreak(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10', '2026-11-11']),
    ).toBe(3);
  });

  test('unsorted input with duplicates', () => {
    expect(longestStreak(['2026-11-02', '2026-11-01', '2026-11-02'])).toBe(2);
  });
});

describe('goalProgress', () => {
  test('share of the goal, capped at 1', () => {
    expect(goalProgress(0, 20)).toBe(0);
    expect(goalProgress(5, 20)).toBe(0.25);
    expect(goalProgress(30, 20)).toBe(1);
  });

  test('a goal of 0 counts as reached', () => {
    expect(goalProgress(0, 0)).toBe(1);
  });
});

describe('dayProgress', () => {
  test('is the further of the two goals', () => {
    expect(dayProgress(5, 20, 80, 100)).toBe(0.8);
    expect(dayProgress(15, 20, 10, 100)).toBe(0.75);
  });

  test('one goal reached is enough', () => {
    expect(dayProgress(0, 20, 120, 100)).toBe(1);
    expect(dayProgress(20, 20, 0, 100)).toBe(1);
  });
});

describe('freezeState', () => {
  const run = (from: string, days: number) => Array.from({ length: days }, (_, i) => addDays(from, i));

  test('earns one freeze per 7 days in a row, at most 2', () => {
    expect(freezeState(run('2026-12-01', 6), [], '2026-12-07').held).toBe(0);
    expect(freezeState(run('2026-12-01', 7), [], '2026-12-08').held).toBe(1);
    expect(freezeState(run('2026-12-01', 14), [], '2026-12-15').held).toBe(2);
    expect(freezeState(run('2026-12-01', 30), [], '2026-12-31').held).toBe(2);
  });

  test("today's goal can complete the 7 days", () => {
    expect(freezeState(run('2026-12-01', 7), [], '2026-12-07').held).toBe(1);
  });

  test('covers a missed day when a freeze is held', () => {
    // 7 days met, then yesterday (12-08) missed; today is 12-09.
    expect(freezeState(run('2026-12-01', 7), [], '2026-12-09')).toEqual({ held: 0, toUse: ['2026-12-08'] });
  });

  test('covers two missed days only with two freezes', () => {
    expect(freezeState(run('2026-12-01', 7), [], '2026-12-10')).toEqual({ held: 1, toUse: [] });
    expect(freezeState(run('2026-12-01', 14), [], '2026-12-17')).toEqual({
      held: 0,
      toUse: ['2026-12-15', '2026-12-16'],
    });
  });

  test('a used freeze is not used again and keeps the run', () => {
    const met = [...run('2026-12-01', 7), ...run('2026-12-09', 3)];
    expect(freezeState(met, ['2026-12-08'], '2026-12-12')).toEqual({ held: 0, toUse: [] });
    // The run goes on through the frozen day: 7 + 6 more days met earn the next one.
    const longer = [...run('2026-12-01', 7), ...run('2026-12-09', 7)];
    expect(freezeState(longer, ['2026-12-08'], '2026-12-16').held).toBe(1);
  });

  test('nothing to do without any day met', () => {
    expect(freezeState([], [], '2026-12-09')).toEqual({ held: 0, toUse: [] });
  });
});

describe('weeklyStreak', () => {
  // 2026-12-14 is a Monday.
  test('counts weeks in a row with enough days', () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-14', '2026-12-15', '2026-12-16'];
    expect(weeklyStreak(days, '2026-12-16', 3)).toEqual({ streak: 2, thisWeek: 3, daysLeft: 5 });
  });

  test('this week still open: the streak ends last week', () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-14'];
    expect(weeklyStreak(days, '2026-12-15', 3)).toEqual({ streak: 1, thisWeek: 1, daysLeft: 6 });
  });

  test('a week with too few days ends it', () => {
    const days = ['2026-11-30', '2026-12-01', '2026-12-07'];
    expect(weeklyStreak(days, '2026-12-15', 2).streak).toBe(0);
  });

  test('Sunday has one day left', () => {
    expect(weeklyStreak([], '2026-12-20', 5).daysLeft).toBe(1);
  });
});

describe('streakLook', () => {
  const today = '2026-12-20';
  it('lights up once today is done', () => {
    expect(streakLook({ metToday: true, frozenDates: ['2026-12-19'], today })).toBe('lit');
  });
  it('is on ice while a freeze covered yesterday and today is not done', () => {
    expect(streakLook({ metToday: false, frozenDates: ['2026-12-19'], today })).toBe('ice');
  });
  it('is empty when today is not done and no freeze holds it', () => {
    expect(streakLook({ metToday: false, frozenDates: ['2026-12-15'], today })).toBe('open');
  });
  it('is lit in weekly mode when the week is done', () => {
    expect(streakLook({ metToday: false, frozenDates: [], today, weekDone: true })).toBe('lit');
  });
});
