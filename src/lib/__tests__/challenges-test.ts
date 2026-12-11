import { isReady, progressText, share, sortChallenges, titleNumber, type Challenge } from '@/lib/challenges';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

function challenge(key: string, progress: number, target: number, extra: Partial<Challenge> = {}): Challenge {
  return {
    key,
    period: key.startsWith('week') ? 'week' : 'day',
    target,
    rubies: 10,
    periodStart: '2026-12-07',
    progress,
    claimed: false,
    ...extra,
  };
}

describe('isReady and share', () => {
  it('is ready once reached and not collected', () => {
    expect(isReady(challenge('day_cards', 20, 20))).toBe(true);
    expect(isReady(challenge('day_cards', 25, 20))).toBe(true);
    expect(isReady(challenge('day_cards', 19, 20))).toBe(false);
    expect(isReady(challenge('day_cards', 20, 20, { claimed: true }))).toBe(false);
  });

  it('keeps the share between 0 and 1', () => {
    expect(share(challenge('day_cards', 10, 20))).toBe(0.5);
    expect(share(challenge('day_cards', 40, 20))).toBe(1);
    expect(share(challenge('day_cards', 0, 20))).toBe(0);
  });
});

describe('sortChallenges', () => {
  it('puts ready ones first, then the furthest along, collected last', () => {
    const list = [
      challenge('week_goals', 5, 5, { claimed: true }),
      challenge('day_focus', 5, 25),
      challenge('week_rubies', 400, 500),
      challenge('day_cards', 20, 20),
    ];
    expect(sortChallenges(list).map((c) => c.key)).toEqual([
      'day_cards',
      'week_rubies',
      'day_focus',
      'week_goals',
    ]);
  });

  it("puts today's before the week's when equal", () => {
    const list = [challenge('week_goals', 0, 5), challenge('day_goal', 0, 1)];
    expect(sortChallenges(list).map((c) => c.key)).toEqual(['day_goal', 'week_goals']);
  });
});

describe('texts', () => {
  it('shows weekly focus in hours in the title and minutes in the progress', () => {
    const c = challenge('week_focus', 45, 120);
    expect(titleNumber(c)).toBe(2);
    expect(progressText(c)).toBe('45 / 120 min');
  });

  it('caps the progress at the target', () => {
    expect(progressText(challenge('day_cards', 31, 20))).toBe('20 / 20');
  });
});
