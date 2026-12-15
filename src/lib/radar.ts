/**
 * Geometry of the spider (radar) chart on the statistics page. Pure
 * functions, so they can be tested without drawing.
 */

export type Point = { x: number; y: number };

/**
 * The point on axis `index` of `count` axes at `fraction` (0 = centre,
 * 1 = edge) of `radius` around (cx, cy). The first axis points straight
 * up; the others follow clockwise.
 */
export function radarPoint(
  index: number,
  count: number,
  fraction: number,
  radius: number,
  cx: number,
  cy: number,
): Point {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
  const r = radius * fraction;
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

/**
 * Each value as a fraction of the largest, so the busiest area reaches the
 * edge. All zero (or nothing) gives all zeros, never a division by zero.
 * Negative values count as zero.
 */
export function radarFractions(values: readonly number[]): number[] {
  const max = Math.max(0, ...values);
  if (max <= 0) return values.map(() => 0);
  return values.map((v) => Math.max(0, v) / max);
}

/** An SVG path through the points, closed: "M x y L x y ... Z". */
export function polygonPath(points: readonly Point[]): string {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  const round = (n: number) => Math.round(n * 10) / 10;
  return (
    `M${round(first.x)} ${round(first.y)}` +
    rest.map((p) => ` L${round(p.x)} ${round(p.y)}`).join('') +
    ' Z'
  );
}

/** The grid ring at `fraction` of the radius: a polygon through every axis. */
export function ringPath(count: number, fraction: number, radius: number, cx: number, cy: number): string {
  return polygonPath(
    Array.from({ length: count }, (_, i) => radarPoint(i, count, fraction, radius, cx, cy)),
  );
}
