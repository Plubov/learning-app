/**
 * Where a dragged word tile goes in the sentence line (BuildExercise). The
 * line wraps like text, so a tile is put before the first tile that is on
 * a later row than the finger, or on the same row and right of the finger.
 * Pure, so it can be tested. `insertionIndex`, `isOver` and `nudgeFor` are
 * also worklets: they run on the UI thread while a tile is dragged.
 */

/** A tile's place and size, in the same coordinates as the finger. */
export type TileBox = { x: number; y: number; width: number; height: number };

/**
 * The position in the line (0 = first) for a tile dropped at (x, y), given
 * the other tiles of the line in their order. A tile not measured yet
 * (null) is skipped.
 */
export function insertionIndex(boxes: readonly (TileBox | null)[], x: number, y: number): number {
  'worklet';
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
  'worklet';
  return (
    x >= area.x - margin &&
    x <= area.x + area.width + margin &&
    y >= area.y - margin &&
    y <= area.y + area.height + margin
  );
}

/**
 * How far a tile of the line moves aside while another is dragged over the
 * line, to show the gap the dragged one would drop into: the tile before
 * the gap moves left, the one after it right, the others stay.
 * @param slot the tile's position among the line's other tiles (undefined: not one of them)
 * @param gap where the dragged tile would go (insertionIndex), or -1 when it is not over the line
 */
export function nudgeFor(slot: number | undefined, gap: number, distance: number): number {
  'worklet';
  if (slot === undefined || gap < 0) return 0;
  if (slot === gap - 1) return -distance;
  if (slot === gap) return distance;
  return 0;
}

/** `order` with `item` moved to `at` (taken out first if it is in it). */
export function placeAt<T>(order: readonly T[], item: T, at: number): T[] {
  const others = order.filter((other) => other !== item);
  const index = Math.max(0, Math.min(at, others.length));
  return [...others.slice(0, index), item, ...others.slice(index)];
}
