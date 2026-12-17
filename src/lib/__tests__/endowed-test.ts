import { endowedProgress } from '@/lib/endowed';

describe('endowedProgress', () => {
  it('starts a little filled and ends full', () => {
    expect(endowedProgress(0, 9)).toBeCloseTo(0.1);
    expect(endowedProgress(9, 9)).toBe(1);
  });

  it('grows with every page', () => {
    expect(endowedProgress(4, 9)).toBeGreaterThan(endowedProgress(3, 9));
  });

  it('is 0 for an empty session and never above 1', () => {
    expect(endowedProgress(0, 0)).toBe(0);
    expect(endowedProgress(12, 9)).toBe(1);
  });
});
