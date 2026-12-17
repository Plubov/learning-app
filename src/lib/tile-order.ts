/**
 * Where a dragged word tile goes in the sentence line (BuildExercise). The
 * line wraps like text, so a tile is put before the first tile that is on
 * a later row than the finger, or on the same row and right of the finger.
 * Pure, so it can be tested. `insertionIndex`, `nearestRow`, `isOver`,
 * `sameRow` and `nudgeFor` are also worklets: they run on the UI thread while a tile is dragged.
 */

/** A tile's place and size, in the same coordinates as the finger. */
export type TileBox = { x: number; y: number; width: number; height: number };

/** Whether two tiles are on the same row of the line. */
export function sameRow(a: TileBox, b: TileBox): boolean {
  'worklet';
  return Math.abs(a.y - b.y) < Math.min(a.height, b.height) / 2;
}

/**
 * A tile of the line's row nearest to height `y` (0 inside a row), or null
 * when no tile is measured.
 */
export function nearestRow(boxes: readonly (TileBox | null)[], y: number): TileBox | null {
  'worklet';
  let row: TileBox | null = null;
  let nearest = Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (!box) continue;
    const distance = y < box.y ? box.y - y : y > box.y + box.height ? y - box.y - box.height : 0;
    if (distance < nearest) {
      nearest = distance;
      row = box;
    }
  }
  return row;
}

/**
 * The position in the line (0 = first) for a tile dropped at (x, y), given
 * the other tiles of the line in their order. The row is the one nearest to
 * the finger (a finger a little above or below the line counts as on its
 * first or last row); on it, the tile goes before the first tile whose
 * middle is right of the finger, or after the row's last tile. A tile not
 * measured yet (null) is skipped.
 */
export function insertionIndex(boxes: readonly (TileBox | null)[], x: number, y: number): number {
  'worklet';
  const row = nearestRow(boxes, y);
  if (!row) return 0;
  let after = 0;
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (!box || !sameRow(box, row)) continue;
    if (x < box.x + box.width / 2) return i;
    after = i + 1;
  }
  return after;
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
 * line, to show the gap the dragged one would drop into: on the finger's
 * row, the tiles before the gap move left and the tiles after it right, all
 * by the same distance, so none of them overlap; other rows stay.
 * @param slot the tile's position among the line's other tiles (undefined: not one of them)
 * @param gap where the dragged tile would go (insertionIndex), or -1 when it is not over the line
 * @param boxes the line's other tiles, as measured when the drag began
 * @param row a tile of the finger's row (nearestRow)
 */
export function nudgeFor(
  slot: number | undefined,
  gap: number,
  distance: number,
  boxes: readonly (TileBox | null)[],
  row: TileBox | null,
): number {
  'worklet';
  if (slot === undefined || gap < 0 || !row) return 0;
  const own = boxes[slot];
  if (!own || !sameRow(own, row)) return 0;
  return slot < gap ? -distance : distance;
}

/** `order` with `item` moved to `at` (taken out first if it is in it). */
export function placeAt<T>(order: readonly T[], item: T, at: number): T[] {
  const others = order.filter((other) => other !== item);
  const index = Math.max(0, Math.min(at, others.length));
  return [...others.slice(0, index), item, ...others.slice(index)];
}
