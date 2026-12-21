/**
 * The review outbox's pure parts (no storage, no network), so they can be
 * tested. A rating is kept on the device first and sent to the database
 * later (review-outbox.ts): the flashcards go on without a connection.
 */
import { isDueInSession } from '@/lib/review-session';
import type { CardSchedule, ReviewRating } from '@/lib/scheduling';

/** One rating waiting to be sent: the arguments of `record_review`, as they will be sent. */
export type QueuedReview = {
  /** Made on the device; the database saves a review with a known id only once. */
  clientId: string;
  cardId: string;
  args: {
    p_card_id: string;
    p_rating: ReviewRating;
    p_reviewed_at: string;
    p_schedule: CardSchedule;
    p_duration_ms: number;
    p_device_id: string;
    p_time_zone: string;
    p_correct?: boolean;
    /** Structured answer (CLAUDE.md rule 10), e.g. { type: 'text', value: '…' }. */
    p_response?: { type: string; value?: string; checked?: 'ai' };
    p_client_id: string;
  };
};

/** What the database said when a review was sent (see count_activity). */
export type SyncedReview = {
  clientId: string;
  points: number;
  bonus: number;
  goalReached: boolean;
};

/** How a failed send is handled. */
export type SendFailure = 'retry' | 'saved' | 'rejected';

/** Database errors that pass: conflicts between transactions, a cancelled query, the connection or the server's resources. */
const PASSING = new Set(['40001', '40P01', '57014']);

/**
 * What a failed send means:
 *   saved     the review is there already (23505: its id is stored; an
 *             earlier send that seemed to time out got through after all)
 *   retry     no connection, a timeout, an expired sign-in (PGRST3..) or a
 *             passing database error: tried again later
 *   rejected  the database refuses it (e.g. the card was deleted) and would
 *             every time: set aside (kept, never dropped silently) and the
 *             ones after it go on
 */
export function classifyFailure(error: { code?: string | null } | null | undefined): SendFailure {
  const code = error?.code ?? '';
  if (code === '23505') return 'saved';
  if (code === '' || code.startsWith('PGRST3') || code.startsWith('08') || code.startsWith('53') || PASSING.has(code)) {
    return 'retry';
  }
  return 'rejected';
}

/**
 * Cards as loaded from the database, with the ratings that are still in
 * the outbox applied on top: the database does not know them yet, so
 * without this a card rated offline would come back after a reload (and a
 * new word would be introduced twice). Cards that are then no longer due
 * in this session are left out. Ratings are applied in the order made.
 */
export function applyPending<T extends { id: string; due_at: string }>(
  cards: readonly T[],
  pending: readonly QueuedReview[],
  now: Date,
): T[] {
  if (pending.length === 0) return [...cards];
  const latest = new Map<string, CardSchedule>();
  for (const review of pending) latest.set(review.cardId, review.args.p_schedule);
  return cards
    .map((card) => {
      const schedule = latest.get(card.id);
      return schedule ? { ...card, ...schedule } : card;
    })
    .filter((card) => !latest.has(card.id) || isDueInSession(card.due_at, now));
}

/**
 * A random id in the form the database expects (a version 4 uuid). Uses the
 * system's random numbers where there are any (browsers, Hermes) and
 * Math.random otherwise; it only has to be unique, not secret.
 */
export function newClientId(random: (bytes: Uint8Array) => void = fillRandom): string {
  const bytes = new Uint8Array(16);
  random(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function fillRandom(bytes: Uint8Array): void {
  const system = (globalThis as { crypto?: { getRandomValues?: (array: Uint8Array) => Uint8Array } }).crypto;
  if (system?.getRandomValues) {
    system.getRandomValues(bytes);
    return;
  }
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
}
