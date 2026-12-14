import {
  nearestEstimate,
  validateSuggestedActivities,
  validateSuggestedMilestones,
} from '../../../supabase/functions/_shared/course-schemas';

describe('validateSuggestedMilestones', () => {
  it('cleans the titles and cuts the list to the room left', () => {
    const result = validateSuggestedMilestones({ milestones: [' A ', 'B', 'C'] }, 2);
    expect(result).toEqual({ ok: true, value: { milestones: ['A', 'B'] } });
  });

  it('rejects empty and too long titles', () => {
    expect(validateSuggestedMilestones({ milestones: ['A', ' '] }, 5).ok).toBe(false);
    expect(validateSuggestedMilestones({ milestones: ['x'.repeat(201)] }, 5).ok).toBe(false);
    expect(validateSuggestedMilestones({ milestones: [] }, 5).ok).toBe(false);
  });
});

describe('validateSuggestedActivities', () => {
  it('keeps 2 to 4 activities with an estimate the edit screen offers', () => {
    const result = validateSuggestedActivities({
      activities: [
        { title: 'Read', estimate_minutes: 45 },
        { title: 'Write', estimate_minutes: 0 },
      ],
    });
    expect(result).toEqual({
      ok: true,
      value: {
        activities: [
          { title: 'Read', estimate_minutes: 30 },
          { title: 'Write', estimate_minutes: null },
        ],
      },
    });
  });

  it('rejects too few or too many', () => {
    const one = { title: 'Read', estimate_minutes: 30 };
    expect(validateSuggestedActivities({ activities: [one] }).ok).toBe(false);
    expect(validateSuggestedActivities({ activities: [one, one, one, one, one] }).ok).toBe(false);
  });
});

describe('nearestEstimate', () => {
  it('snaps to the closest chip', () => {
    expect(nearestEstimate(10)).toBe(15);
    expect(nearestEstimate(90)).toBe(60);
    expect(nearestEstimate(100)).toBe(120);
    expect(nearestEstimate(1000)).toBe(480);
    expect(nearestEstimate(null)).toBeNull();
  });
});
