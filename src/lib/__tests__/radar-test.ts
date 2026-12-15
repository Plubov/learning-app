import { pickerAreas, toggleArea, type Area } from '@/lib/areas';
import { polygonPath, radarFractions, radarPoint, ringPath } from '@/lib/radar';

describe('radarPoint', () => {
  it('puts the first axis straight up', () => {
    const p = radarPoint(0, 5, 1, 100, 150, 150);
    expect(p.x).toBeCloseTo(150);
    expect(p.y).toBeCloseTo(50);
  });

  it('goes clockwise', () => {
    // With 4 axes, the second points right.
    const p = radarPoint(1, 4, 0.5, 100, 0, 0);
    expect(p.x).toBeCloseTo(50);
    expect(p.y).toBeCloseTo(0);
  });

  it('puts fraction 0 at the centre', () => {
    const p = radarPoint(3, 5, 0, 100, 20, 30);
    expect(p.x).toBeCloseTo(20);
    expect(p.y).toBeCloseTo(30);
  });
});

describe('radarFractions', () => {
  it('scales the largest value to 1', () => {
    expect(radarFractions([30, 60, 0, 15, 60])).toEqual([0.5, 1, 0, 0.25, 1]);
  });

  it('gives zeros when nothing was done', () => {
    expect(radarFractions([0, 0, 0, 0, 0])).toEqual([0, 0, 0, 0, 0]);
    expect(radarFractions([])).toEqual([]);
  });

  it('treats negative values as zero', () => {
    expect(radarFractions([-5, 10])).toEqual([0, 1]);
  });
});

describe('polygonPath and ringPath', () => {
  it('closes the shape', () => {
    expect(polygonPath([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 5 }])).toBe('M0 0 L10 0 L5 5 Z');
    expect(polygonPath([])).toBe('');
  });

  it('draws a ring through every axis', () => {
    expect(ringPath(4, 1, 10, 0, 0)).toBe('M0 -10 L10 0 L0 10 L-10 0 Z');
  });
});

describe('toggleArea', () => {
  const four: Area[] = ['health', 'fitness', 'finance', 'career'];

  it('adds an area while fewer than 5 are chosen', () => {
    expect(toggleArea(four, 'growth')).toEqual([...four, 'growth']);
  });

  it('removes a chosen area', () => {
    expect(toggleArea(four, 'fitness')).toEqual(['health', 'finance', 'career']);
  });

  it('adds nothing once 5 are chosen', () => {
    const five: Area[] = [...four, 'growth'];
    expect(toggleArea(five, 'languages')).toEqual(five);
  });
});

describe('pickerAreas', () => {
  const five: Area[] = ['health', 'fitness', 'finance', 'career', 'growth'];

  it('offers the chosen areas', () => {
    expect(pickerAreas(five, 'health')).toEqual(five);
    expect(pickerAreas(five, null)).toEqual(five);
  });

  it('keeps an area that is no longer chosen', () => {
    expect(pickerAreas(five, 'university')).toEqual([...five, 'university']);
  });
});
