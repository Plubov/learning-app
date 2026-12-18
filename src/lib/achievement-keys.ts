/** Achievement keys (see achievements.ts); pure, so it can be tested. */

/** What an achievement is about: the part of its key before the number ("words_100"). */
export type Kind = 'words' | 'streak' | 'lessons' | 'rubies' | 'focus' | 'lucky';

/** The kind and target of a key such as "words_100". */
export function parseKey(key: string): { kind: Kind; target: number } {
  const at = key.lastIndexOf('_');
  return { kind: key.slice(0, at) as Kind, target: Number(key.slice(at + 1)) };
}
