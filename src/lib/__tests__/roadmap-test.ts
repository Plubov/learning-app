import {
  activitiesIn,
  cleanTitle,
  currentMilestone,
  currentStage,
  finishesMilestone,
  timeByMilestone,
  timerChoices,
  nextPosition,
  timeByActivity,
  type Activity,
  type Milestone,
} from '@/lib/roadmap';

const milestone = (id: string, position: number, reached = false): Milestone => ({
  id,
  position,
  title: id,
  dueDate: null,
  reachedAt: reached ? '2026-12-01T10:00:00Z' : null,
});

const activity = (id: string, position: number, where: Partial<Activity>, done = false): Activity => ({
  id,
  milestoneId: null,
  stage: null,
  position,
  title: id,
  estimateMinutes: null,
  doneAt: done ? '2026-12-01T10:00:00Z' : null,
  ...where,
});

describe('currentMilestone', () => {
  it('is the first one not reached, by position', () => {
    expect(currentMilestone([milestone('b', 1), milestone('a', 0, true), milestone('c', 2)])?.id).toBe('b');
  });

  it('is null when all are reached or there are none', () => {
    expect(currentMilestone([milestone('a', 0, true)])).toBeNull();
    expect(currentMilestone([])).toBeNull();
  });
});

describe('activitiesIn', () => {
  const all = [
    activity('done', 0, { milestoneId: 'm' }, true),
    activity('second', 2, { milestoneId: 'm' }),
    activity('first', 1, { milestoneId: 'm' }),
    activity('other', 0, { milestoneId: 'x' }),
    activity('stage', 0, { stage: 1 }),
  ];

  it('puts open ones first, each group in order', () => {
    expect(activitiesIn(all, { milestoneId: 'm' }).map((a) => a.id)).toEqual(['first', 'second', 'done']);
  });

  it('finds the activities of a course stage', () => {
    expect(activitiesIn(all, { stage: 1 }).map((a) => a.id)).toEqual(['stage']);
    expect(activitiesIn(all, { stage: 0 })).toEqual([]);
  });
});

describe('nextPosition', () => {
  it('follows the largest position', () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([{ position: 3 }, { position: 1 }])).toBe(4);
  });
});

describe('timeByActivity', () => {
  it('adds up the time per activity and skips time without one', () => {
    const totals = timeByActivity([
      { activity_id: 'a', started_at: '2026-12-14T10:00:00Z', ended_at: '2026-12-14T10:30:00Z' },
      { activity_id: 'a', started_at: '2026-12-14T11:00:00Z', ended_at: '2026-12-14T11:10:00Z' },
      { activity_id: null, started_at: '2026-12-14T12:00:00Z', ended_at: '2026-12-14T13:00:00Z' },
    ]);
    expect(totals.get('a')).toBe(40 * 60_000);
    expect(totals.size).toBe(1);
  });
});

describe('currentStage', () => {
  it('is the first stage with an unfinished lesson', () => {
    const lessons = [
      { stage: 0, completed: true },
      { stage: 1, completed: false },
      { stage: 2, completed: false },
    ];
    expect(currentStage(3, lessons)).toBe(1);
  });

  it('is the last stage when everything is finished', () => {
    expect(currentStage(2, [{ stage: 0, completed: true }])).toBe(1);
  });

  it('counts lessons past the end of the roadmap in the last stage', () => {
    expect(
      currentStage(2, [
        { stage: 0, completed: true },
        { stage: 5, completed: false },
      ]),
    ).toBe(1);
  });
});

describe('cleanTitle', () => {
  it('trims, normalises and rejects empty titles', () => {
    expect(cleanTitle('  Write the outline ')).toBe('Write the outline');
    expect(cleanTitle('   ')).toBeNull();
    expect(cleanTitle('x'.repeat(250))).toHaveLength(200);
    expect(cleanTitle('가')).toBe('가');
  });
});

describe('timerChoices', () => {
  const ids = (choices: ReturnType<typeof timerChoices>) =>
    choices.map((c) => (c.kind === 'activity' ? c.activity.id : `milestone ${c.milestone.id}`));

  it('lists open activities in roadmap order and skips reached milestones', () => {
    const milestones = [milestone('late', 1), milestone('early', 0), milestone('gone', 2, true)];
    const list = [
      activity('b', 0, { milestoneId: 'late' }),
      activity('a2', 1, { milestoneId: 'early' }),
      activity('a1', 0, { milestoneId: 'early' }),
      activity('done', 2, { milestoneId: 'early' }, true),
      activity('old', 0, { milestoneId: 'gone' }),
    ];
    expect(ids(timerChoices(list, milestones))).toEqual(['a1', 'a2', 'b']);
  });

  it('offers a milestone itself only when it has no activities', () => {
    const milestones = [
      milestone('empty', 0),
      milestone('full', 1),
      milestone('allDone', 2),
      milestone('empty2', 3),
    ];
    const list = [
      activity('f', 0, { milestoneId: 'full' }),
      activity('d', 0, { milestoneId: 'allDone' }, true),
    ];
    expect(ids(timerChoices(list, milestones))).toEqual(['milestone empty', 'f', 'milestone empty2']);
  });

  it('orders course activities by stage', () => {
    const list = [activity('s1', 0, { stage: 1 }), activity('s0', 5, { stage: 0 })];
    expect(ids(timerChoices(list, []))).toEqual(['s0', 's1']);
  });
});

describe('timeByMilestone', () => {
  it('adds up time booked on each milestone', () => {
    const totals = timeByMilestone([
      { milestone_id: 'm', started_at: '2026-12-14T10:00:00Z', ended_at: '2026-12-14T10:20:00Z' },
      { milestone_id: null, started_at: '2026-12-14T11:00:00Z', ended_at: '2026-12-14T12:00:00Z' },
    ]);
    expect(totals.get('m')).toBe(20 * 60_000);
    expect(totals.size).toBe(1);
  });
});

describe('finishesMilestone', () => {
  const list = [
    activity('a', 0, { milestoneId: 'm' }, true),
    activity('b', 1, { milestoneId: 'm' }),
    activity('c', 0, { milestoneId: 'other' }),
  ];

  it('is true for the last open activity of a milestone', () => {
    expect(finishesMilestone(list, list[1])).toBe(true);
  });

  it('is false while others are open, and outside milestones', () => {
    expect(finishesMilestone([...list, activity('d', 2, { milestoneId: 'm' })], list[1])).toBe(false);
    expect(finishesMilestone(list, activity('s', 0, { stage: 0 }))).toBe(false);
  });
});
