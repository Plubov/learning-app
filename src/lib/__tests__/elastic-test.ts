import { stretchFor } from '@/lib/elastic';

describe('stretchFor', () => {
  it('does not stretch without a pull', () => {
    expect(stretchFor(0, 800)).toBe(0);
    expect(stretchFor(-20, 800)).toBe(0);
    expect(stretchFor(50, 0)).toBe(0);
  });

  it('grows with the pull, but less and less', () => {
    const [a, b, c] = [100, 200, 300].map((pull) => stretchFor(pull, 800));
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(c - b).toBeLessThan(b - a);
  });

  it('stays below 12 %', () => {
    expect(stretchFor(100000, 800)).toBeLessThan(0.12);
  });
});
