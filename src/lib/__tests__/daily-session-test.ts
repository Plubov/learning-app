import { CARDS_WITH_LESSON, currentCourse, dailyPlan, type PlanCourse } from '@/lib/daily-session';

const lesson = (step: 'start' | 'learn' | 'practise' = 'start') => ({ id: 'L4', position: 4, title: 'Food', step });
const course = (over: Partial<PlanCourse> = {}): PlanCourse => ({
  id: 'c1',
  title: 'Korean',
  planned: true,
  next: lesson(),
  review: null,
  ...over,
});

describe('currentCourse', () => {
  it('takes the first planned course with something open', () => {
    const done = course({ id: 'done', next: null });
    const unplanned = course({ id: 'new', planned: false });
    expect(currentCourse([done, unplanned, course({ id: 'c2' })])?.id).toBe('c2');
    expect(currentCourse([done, unplanned])).toBeNull();
  });
});

describe('dailyPlan', () => {
  it('combines a few cards with the next lesson', () => {
    const plan = dailyPlan([course()], 40);
    expect(plan).toEqual({
      cards: CARDS_WITH_LESSON,
      limit: CARDS_WITH_LESSON,
      part: { kind: 'lesson', courseId: 'c1', courseTitle: 'Korean', lessonId: 'L4', position: 4, title: 'Food' },
      minutes: 13,
    });
  });

  it('prefers a due review stop to the next lesson', () => {
    const plan = dailyPlan([course({ review: { afterId: 'L3', afterPosition: 3 } })], 2);
    expect(plan?.part).toEqual({ kind: 'stop', courseId: 'c1', courseTitle: 'Korean', afterId: 'L3', upTo: 3 });
    expect(plan?.cards).toBe(2);
  });

  it('is shorter when the lesson is only practised again', () => {
    expect(dailyPlan([course({ next: lesson('practise') })], 0)?.minutes).toBe(6);
  });

  it('is all of today’s cards when no lesson is open', () => {
    const plan = dailyPlan([course({ next: null })], 40);
    expect(plan).toEqual({ cards: 40, limit: undefined, part: null, minutes: 7 });
  });

  it('is the lesson alone when no cards are due', () => {
    expect(dailyPlan([course()], 0)?.cards).toBe(0);
  });

  it('is nothing when there is nothing to do', () => {
    expect(dailyPlan([], 0)).toBeNull();
    expect(dailyPlan([course({ next: null })], 0)).toBeNull();
  });
});
