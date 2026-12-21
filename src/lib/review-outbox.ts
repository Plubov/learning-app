/**
 * The review outbox: flashcard ratings are kept on the device first and
 * sent to the database in the background, one after the other in the order
 * they were made, whenever there is a connection. So the flashcards go on
 * through short (or long) losses of connection. Each review carries an id
 * made on the device, and the database saves a review with a known id only
 * once, so sending one again after a lost answer is safe.
 *
 * Stored with AsyncStorage (localStorage on the web). Pure parts and their
 * tests: outbox-core.ts.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { withTimeout } from '@/lib/network';
import { classifyFailure, type QueuedReview, type SyncedReview } from '@/lib/outbox-core';
import { supabase } from '@/lib/supabase';

const QUEUE_KEY = 'review_outbox_v1';
/** Reviews the database refused: kept (the history is append-only), shown, not sent again. */
const REJECTED_KEY = 'review_outbox_rejected_v1';
/** How long one send may take before it counts as "no connection". */
const SEND_MS = 15000;
/** How often a waiting outbox is tried again while the app is open. */
const RETRY_MS = 20000;

let queue: QueuedReview[] | null = null; // loaded once, then kept in memory and written through
let rejected: QueuedReview[] = [];
let sending: Promise<void> | null = null;
const countListeners = new Set<(waiting: number) => void>();
const syncListeners = new Set<(synced: SyncedReview) => void>();

async function loaded(): Promise<QueuedReview[]> {
  if (queue === null) {
    const [stored, refused] = await Promise.all([AsyncStorage.getItem(QUEUE_KEY), AsyncStorage.getItem(REJECTED_KEY)]);
    // Another call may have loaded it meanwhile.
    if (queue === null) {
      queue = stored ? (JSON.parse(stored) as QueuedReview[]) : [];
      rejected = refused ? (JSON.parse(refused) as QueuedReview[]) : [];
    }
  }
  return queue;
}

/** Reviews this app has sent (or set aside) since it started: never taken back from storage. */
const done = new Set<string>();

/**
 * Two tabs (or windows) of the website share the stored outbox but each
 * keeps its own copy in memory: before writing, what another one stored
 * meanwhile is merged in, so no rating gets lost. Ordered by the time rated.
 */
async function mergeStored(): Promise<void> {
  const stored = await AsyncStorage.getItem(QUEUE_KEY);
  if (!stored || queue === null) return;
  const known = new Set(queue.map((review) => review.clientId));
  const fromOthers = (JSON.parse(stored) as QueuedReview[]).filter(
    (review) => !known.has(review.clientId) && !done.has(review.clientId),
  );
  if (fromOthers.length === 0) return;
  // Kept in place (not a new array): a running send loop holds this list.
  queue.push(...fromOthers);
  queue.sort((a, b) => a.args.p_reviewed_at.localeCompare(b.args.p_reviewed_at));
}

async function save(): Promise<void> {
  await mergeStored();
  await Promise.all([
    AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue ?? [])),
    AsyncStorage.setItem(REJECTED_KEY, JSON.stringify(rejected)),
  ]);
  const waiting = queue?.length ?? 0;
  countListeners.forEach((listener) => listener(waiting));
}

/** The ratings not sent yet, oldest first (to lay over cards loaded from the database). */
export async function pendingReviews(): Promise<QueuedReview[]> {
  return [...(await loaded())];
}

/** Keeps a rating and starts sending; resolves once it is stored on the device. */
export async function queueReview(review: QueuedReview): Promise<void> {
  const list = await loaded();
  list.push(review);
  await save();
  void flushOutbox();
}

/**
 * Sends the waiting reviews, oldest first, one at a time (a card rated
 * Again and then Good must arrive in that order). Stops at the first one
 * that cannot be sent for lack of connection; tried again later. Only one
 * run at a time.
 */
export function flushOutbox(): Promise<void> {
  sending ??= (async () => {
    try {
      const list = await loaded();
      while (list.length > 0) {
        const next = list[0];
        let result: Awaited<ReturnType<typeof send>>;
        try {
          result = await withTimeout(send(next), SEND_MS);
        } catch {
          return; // no connection (or too slow): try again later
        }
        if (result.error) {
          const failure = classifyFailure(result.error);
          if (failure === 'retry') return;
          if (failure === 'rejected') rejected.push(next);
        }
        done.add(next.clientId);
        list.shift();
        await save();
        if (!result.error && result.data) {
          const synced: SyncedReview = { clientId: next.clientId, ...result.data };
          syncListeners.forEach((listener) => listener(synced));
        }
      }
    } finally {
      sending = null;
    }
  })();
  return sending;
}

async function send(review: QueuedReview) {
  const { data, error } = await supabase.rpc('record_review', review.args);
  // jsonb arrives typed only as "Json"; its shape is fixed by the migration (count_activity).
  const result = data as { points?: number; bonus?: number; goal_reached?: boolean; duplicate?: boolean } | null;
  return {
    error,
    data:
      result && !result.duplicate
        ? { points: result.points ?? 0, bonus: result.bonus ?? 0, goalReached: result.goal_reached === true }
        : null,
  };
}

/** Called with each review the database has saved (points, lucky bonus, daily goal). Returns the unsubscribe. */
export function onReviewSynced(listener: (synced: SyncedReview) => void): () => void {
  syncListeners.add(listener);
  return () => {
    syncListeners.delete(listener);
  };
}

/** The number of reviews waiting to be sent, kept up to date. */
export function useWaitingReviews(): { waiting: number; rejected: number } {
  const [state, setState] = useState({ waiting: 0, rejected: 0 });
  useEffect(() => {
    let active = true;
    const update = (waiting: number) => active && setState({ waiting, rejected: rejected.length });
    loaded().then((list) => update(list.length), () => {});
    countListeners.add(update);
    return () => {
      active = false;
      countListeners.delete(update);
    };
  }, []);
  return state;
}

let started = false;

/**
 * Keeps the outbox moving while the app runs: right away, when the
 * connection comes back (web), when the app comes to the front, and every
 * 20 seconds while something is waiting. Called once by the signed-in layout.
 */
export function startOutbox(): void {
  if (started) return;
  started = true;
  void flushOutbox();
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('online', () => void flushOutbox());
  }
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void flushOutbox();
  });
  setInterval(() => {
    if ((queue?.length ?? 0) > 0) void flushOutbox();
  }, RETRY_MS);
}
