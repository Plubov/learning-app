import { insertionIndex, isOver, nudgeFor, placeAt, type TileBox } from '@/lib/tile-order';

const tile = (x: number, y: number): TileBox => ({ x, y, width: 60, height: 40 });

describe('insertionIndex', () => {
  // Two rows: three tiles on the first, one on the second.
  const line = [tile(0, 0), tile(70, 0), tile(140, 0), tile(0, 50)];

  it('puts a tile before the tile whose left half it is on', () => {
    expect(insertionIndex(line, 10, 20)).toBe(0);
    expect(insertionIndex(line, 80, 20)).toBe(1);
    expect(insertionIndex(line, 110, 20)).toBe(2);
  });

  it('goes to the end of a row when dropped right of it', () => {
    expect(insertionIndex(line, 300, 20)).toBe(3);
  });

  it('follows the rows of the line', () => {
    expect(insertionIndex(line, 10, 70)).toBe(3);
    expect(insertionIndex(line, 200, 70)).toBe(4);
  });

  it('is 0 in an empty line and skips tiles not measured yet', () => {
    expect(insertionIndex([], 10, 10)).toBe(0);
    expect(insertionIndex([null, tile(70, 0)], 80, 20)).toBe(1);
  });
});

describe('isOver', () => {
  it('allows some room around the area', () => {
    const area = { x: 0, y: 100, width: 300, height: 60 };
    expect(isOver(area, 150, 90)).toBe(true);
    expect(isOver(area, 150, 60)).toBe(false);
  });
});

describe('placeAt', () => {
  it('inserts a new item and moves an existing one', () => {
    expect(placeAt([1, 2, 3], 9, 1)).toEqual([1, 9, 2, 3]);
    expect(placeAt([1, 2, 3], 1, 2)).toEqual([2, 3, 1]);
    expect(placeAt([1, 2, 3], 3, 0)).toEqual([3, 1, 2]);
    expect(placeAt([1, 2], 5, 10)).toEqual([1, 2, 5]);
  });
});

describe('nudgeFor', () => {
  it('moves the tiles on both sides of the gap apart', () => {
    expect(nudgeFor(1, 2, 10)).toBe(-10);
    expect(nudgeFor(2, 2, 10)).toBe(10);
    expect(nudgeFor(0, 2, 10)).toBe(0);
    expect(nudgeFor(3, 2, 10)).toBe(0);
  });

  it('leaves every tile alone when nothing is over the line, and tiles not in it', () => {
    expect(nudgeFor(1, -1, 10)).toBe(0);
    expect(nudgeFor(undefined, 1, 10)).toBe(0);
  });

  it('at the start or end only one tile moves', () => {
    expect(nudgeFor(0, 0, 10)).toBe(10);
    expect(nudgeFor(2, 3, 10)).toBe(-10);
  });
});
