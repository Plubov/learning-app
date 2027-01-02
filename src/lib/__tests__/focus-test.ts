import {
  awayNeedsQuestion,
  daysLeftInWeek,
  formatClock,
  formatDuration,
  isoWeekday,
  milestonePassed,
  reached,
  share,
  splitStretch,
  goalTargets,
  stepGoal,
  switchGoal,
  todayGoalMs,
  weekStart,
} from '../focus';

const MIN = 60_000;

describe('weeks', () => {
  test('Monday is 1 and Sunday is 7', () => {
    expect(isoWeekday('2026-11-16')).toBe(1);
    expect(isoWeekday('2026-11-22')).toBe(7);
  });

  test('the week starts on Monday, also across a month end', () => {
    expect(weekStart('2026-11-20')).toBe('2026-11-16');
    expect(weekStart('2026-11-16')).toBe('2026-11-16');
    expect(weekStart('2026-12-02')).toBe('2026-11-30');
  });

  test('days left include today', () => {
    expect(daysLeftInWeek('2026-11-16')).toBe(7);
    expect(daysLeftInWeek('2026-11-22')).toBe(1);
  });
});

describe('todayGoalMs', () => {
  test('no weekly goal gives no daily goal', () => {
    expect(todayGoalMs(null, 0, '2026-11-16')).toBeNull();
  });

  test('on Monday the week is spread evenly', () => {
    expect(todayGoalMs(420, 0, '2026-11-16')).toBe(60 * MIN);
  });

  test('a slow start makes the remaining days longer', () => {
    // Friday: 2 h of 7 h done, 5 h left over 3 days = 100 min.
    expect(todayGoalMs(420, 120 * MIN, '2026-11-20')).toBe(100 * MIN);
  });

  test('rounds up to whole minutes', () => {
    expect(todayGoalMs(100, 0, '2026-11-16')).toBe(15 * MIN);
  });

  test('a week already done needs nothing more today', () => {
    expect(todayGoalMs(60, 90 * MIN, '2026-11-18')).toBe(0);
  });
});

describe('progress and celebrations', () => {
  test('share is capped and 0 without a goal', () => {
    expect(share(30 * MIN, 60 * MIN)).toBe(0.5);
    expect(share(90 * MIN, 60 * MIN)).toBe(1);
    expect(share(30 * MIN, null)).toBe(0);
    expect(share(30 * MIN, 0)).toBe(0);
  });

  test('reached is true only for the step that crosses the goal', () => {
    expect(reached(59 * MIN, 60 * MIN, 60 * MIN)).toBe(true);
    expect(reached(60 * MIN, 61 * MIN, 60 * MIN)).toBe(false);
    expect(reached(10 * MIN, 20 * MIN, 60 * MIN)).toBe(false);
    expect(reached(0, 10 * MIN, 0)).toBe(false);
    expect(reached(0, 10 * MIN, null)).toBe(false);
  });

  test('milestones every 25 minutes', () => {
    expect(milestonePassed(24 * MIN, 25 * MIN)).toBe(25 * MIN);
    expect(milestonePassed(25 * MIN, 26 * MIN)).toBeNull();
    expect(milestonePassed(49 * MIN, 51 * MIN)).toBe(50 * MIN);
    expect(milestonePassed(0, 1000)).toBeNull();
  });
});

describe('formatting', () => {
  test('durations', () => {
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(25 * MIN + 59_000)).toBe('25 min');
    expect(formatDuration(60 * MIN)).toBe('1 h');
    expect(formatDuration(65 * MIN)).toBe('1 h 05 min');
  });

  test('the clock', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(247_000)).toBe('4:07');
    expect(formatClock(3_729_000)).toBe('1:02:09');
  });
});

describe('goal steps', () => {
  test('steps of 30 minutes a week and 15 a day, within the limits', () => {
    expect(stepGoal({ per: 'week', minutes: 420 }, 1).minutes).toBe(450);
    expect(stepGoal({ per: 'week', minutes: 30 }, -1).minutes).toBe(30);
    expect(stepGoal({ per: 'week', minutes: 4800 }, 1).minutes).toBe(4800);
    expect(stepGoal({ per: 'day', minutes: 45 }, 1).minutes).toBe(60);
    expect(stepGoal({ per: 'day', minutes: 15 }, -1).minutes).toBe(15);
  });

  test('switching between day and week keeps about the same amount', () => {
    expect(switchGoal(null, 'day')).toEqual({ per: 'day', minutes: 45 });
    expect(switchGoal({ per: 'day', minutes: 45 }, 'week')).toEqual({ per: 'week', minutes: 330 });
    expect(switchGoal({ per: 'week', minutes: 300 }, 'day')).toEqual({ per: 'day', minutes: 45 });
    expect(switchGoal({ per: 'week', minutes: 30 }, 'day')).toEqual({ per: 'day', minutes: 15 });
    expect(switchGoal({ per: 'day', minutes: 45 }, 'none')).toBeNull();
  });
});

describe('goalTargets', () => {
  test('a daily goal is the same every day', () => {
    expect(goalTargets({ per: 'day', minutes: 45 }, 500 * MIN, '2026-11-20')).toEqual({
      todayMs: 45 * MIN,
      weekMs: null,
    });
  });

  test('a weekly goal gives today its share', () => {
    expect(goalTargets({ per: 'week', minutes: 420 }, 120 * MIN, '2026-11-20')).toEqual({
      todayMs: 100 * MIN,
      weekMs: 420 * MIN,
    });
  });

  test('no goal, no targets', () => {
    expect(goalTargets(null, 0, '2026-11-20')).toEqual({ todayMs: null, weekMs: null });
  });
});

describe('away from the timer', () => {
  test('asks only after more than two minutes, unless asking is off', () => {
    expect(awayNeedsQuestion(2 * 60_000, false)).toBe(false);
    expect(awayNeedsQuestion(2 * 60_000 + 1, false)).toBe(true);
    expect(awayNeedsQuestion(60 * 60_000, true)).toBe(false);
  });

  test('cuts long stretches into pieces', () => {
    expect(splitStretch(0, 150 * 60_000)).toEqual([
      { start: 0, end: 60 * 60_000 },
      { start: 60 * 60_000, end: 120 * 60_000 },
      { start: 120 * 60_000, end: 150 * 60_000 },
    ]);
    expect(splitStretch(5, 5)).toEqual([]);
  });
});
