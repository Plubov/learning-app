import {
  activitiesIn,
  cleanTitle,
  currentMilestone,
  currentStage,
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
