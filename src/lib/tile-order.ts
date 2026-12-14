/**
 * Where a dragged word tile goes in the sentence line (BuildExercise). The
 * line wraps like text, so a tile is put before the first tile that is on
 * a later row than the finger, or on the same row and right of the finger.
 * Pure, so it can be tested.
 */

/** A tile's place and size, in the same coordinates as the finger. */
export type TileBox = { x: number; y: number; width: number; height: number };

/**
 * The position in the line (0 = first) for a tile dropped at (x, y), given
 * the other tiles of the line in their order. A tile not measured yet
 * (null) is skipped.
 */
export function insertionIndex(boxes: readonly (TileBox | null)[], x: number, y: number): number {
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (!box) continue;
    // The finger is above this tile's row: before it.
    if (y < box.y) return i;
    // On this tile's row and left of its middle: before it.
    if (y <= box.y + box.height && x < box.x + box.width / 2) return i;
  }
  return boxes.length;
}

/** Whether (x, y) is over `area`, with some room around it for a finger. */
export function isOver(area: TileBox, x: number, y: number, margin = 16): boolean {
  return (
    x >= area.x - margin &&
    x <= area.x + area.width + margin &&
    y >= area.y - margin &&
    y <= area.y + area.height + margin
  );
}

/** `order` with `item` moved to `at` (taken out first if it is in it). */
export function placeAt<T>(order: readonly T[], item: T, at: number): T[] {
  const others = order.filter((other) => other !== item);
  const index = Math.max(0, Math.min(at, others.length));
  return [...others.slice(0, index), item, ...others.slice(index)];
}
