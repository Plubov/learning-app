/**
 * The cards of the last flashcard session loaded with a connection, kept
 * on the device, so a session can start (and go on) without one. Each
 * rating updates the kept card too, so a card rated offline does not come
 * back. Per deck ("all" for the daily session of all active decks).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CardSchedule } from '@/lib/scheduling';
import type { SessionCard } from '@/lib/session-cards';

const KEY = 'card_cache_v1';

type Cache = Record<string, SessionCard[]>;

let cache: Cache | null = null;

async function loaded(): Promise<Cache> {
  if (cache === null) {
    const stored = await AsyncStorage.getItem(KEY).catch(() => null);
    cache ??= stored ? (JSON.parse(stored) as Cache) : {};
  }
  return cache;
}

async function save(): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(cache ?? {})).catch(() => {});
}

export async function keepCards(key: string, cards: SessionCard[]): Promise<void> {
  const all = await loaded();
  all[key] = cards;
  await save();
}

export async function keptCards(key: string): Promise<SessionCard[] | null> {
  return (await loaded())[key] ?? null;
}

/** A card was rated: its new schedule, in every kept session that has it. */
export async function updateKeptCard(cardId: string, schedule: CardSchedule): Promise<void> {
  const all = await loaded();
  let changed = false;
  for (const key of Object.keys(all)) {
    all[key] = all[key].map((card) => {
      if (card.id !== cardId) return card;
      changed = true;
      return { ...card, ...schedule };
    });
  }
  if (changed) await save();
}
