import { applyPending, classifyFailure, newClientId, type QueuedReview } from '../outbox-core';
import type { CardSchedule } from '../scheduling';

const now = new Date('2026-12-21T12:00:00Z');

function schedule(dueAt: string, state = 2): CardSchedule {
  return {
    due_at: dueAt,
    stability: 3,
    stability_fast: 3,
    difficulty: 5,
    scheduled_days: 3,
    learning_step: 0,
    state,
    schedule_status: 'review',
    reps: 2,
    lapses: 0,
    last_review_at: now.toISOString(),
  } as CardSchedule;
}

function queued(cardId: string, dueAt: string): QueuedReview {
  return {
    clientId: `c-${cardId}-${dueAt}`,
    cardId,
    args: {
      p_card_id: cardId,
      p_rating: 3,
      p_reviewed_at: now.toISOString(),
      p_schedule: schedule(dueAt),
      p_duration_ms: 1000,
      p_device_id: 'test',
      p_time_zone: 'Europe/Berlin',
      p_client_id: `c-${cardId}`,
    },
  };
}

const card = (id: string) => ({ id, due_at: '2026-12-20T00:00:00Z', state: 2 });

describe('applyPending', () => {
  it('leaves out a card rated offline that is due later', () => {
    const cards = [card('a'), card('b')];
    expect(applyPending(cards, [queued('a', '2026-12-25T00:00:00Z')], now).map((c) => c.id)).toEqual(['b']);
  });

  it('keeps a card that is due again within the session (Again), with its new schedule', () => {
    const result = applyPending([card('a')], [queued('a', '2026-12-21T12:05:00Z')], now);
    expect(result).toHaveLength(1);
    expect(result[0].due_at).toBe('2026-12-21T12:05:00Z');
  });

  it('uses the latest rating of a card (Again, then Good)', () => {
    const pending = [queued('a', '2026-12-21T12:05:00Z'), queued('a', '2026-12-28T00:00:00Z')];
    expect(applyPending([card('a')], pending, now)).toEqual([]);
  });

  it('changes nothing without pending ratings', () => {
    expect(applyPending([card('a')], [], now)).toEqual([card('a')]);
  });
});

describe('classifyFailure', () => {
  it('tries again without a connection or with an expired sign-in', () => {
    expect(classifyFailure({ code: '' })).toBe('retry');
    expect(classifyFailure(null)).toBe('retry');
    expect(classifyFailure({ code: 'PGRST301' })).toBe('retry');
  });

  it('sets a review aside that the database refused', () => {
    expect(classifyFailure({ code: 'P0002' })).toBe('rejected');
  });

  it('counts a review as saved when its id is stored already (an earlier send got through)', () => {
    expect(classifyFailure({ code: '23505' })).toBe('saved');
  });

  it('tries again after passing database errors', () => {
    for (const code of ['40001', '40P01', '57014', '08006', '53300']) expect(classifyFailure({ code })).toBe('retry');
  });
});

describe('newClientId', () => {
  it('is a version 4 uuid', () => {
    expect(newClientId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('differs every time', () => {
    expect(newClientId()).not.toBe(newClientId());
  });
});
