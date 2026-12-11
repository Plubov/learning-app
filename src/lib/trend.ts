/**
 * The 7-day trend lines (focus time on the Focus tab, points in the goal
 * bar). Pure functions, so they can be unit tested; the drawing is in
 * src/components/trend-chart.tsx. Dates are "YYYY-MM-DD" in the device's
 * time zone.
 */
import { addDays, toIsoDate } from '@/lib/streak';

/** Days in a trend: today and the 6 before it. */
export const TREND_DAYS = 7;

/** The last `count` dates, oldest first, ending with `today`. */
export function lastDays(today: string, count = TREND_DAYS): string[] {
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1));
}

/** One value per day in `days`, taken from rows keyed by date; missing days are 0. */
export function valuesByDay<T extends { date: string }>(
  rows: readonly T[],
  days: readonly string[],
  value: (row: T) => number,
): number[] {
  const sums = new Map<string, number>();
  for (const row of rows) sums.set(row.date, (sums.get(row.date) ?? 0) + value(row));
  return days.map((day) => sums.get(day) ?? 0);
}

/**
 * Focus time per day in milliseconds. A stretch counts on the day it
 * started (as the weekly totals do), in the device's time zone.
 */
export function focusByDay(
  stretches: readonly { started_at: string; ended_at: string }[],
  days: readonly string[],
): number[] {
  const rows = stretches.map((s) => ({
    date: toIsoDate(new Date(s.started_at)),
    ms: Math.max(0, Date.parse(s.ended_at) - Date.parse(s.started_at)),
  }));
  return valuesByDay(rows, days, (row) => row.ms);
}

export type ChartPoint = { x: number; y: number };

/**
 * Where each value sits in a chart `width` × `height` pixels, keeping
 * `pad` pixels free on every side (so the dots are not cut off). The
 * highest of the values and `top` (e.g. a daily goal) reaches the top; 0 is
 * at the bottom. All zero: a flat line at the bottom.
 */
export function chartPoints(
  values: readonly number[],
  width: number,
  height: number,
  pad: number,
  top = 0,
): ChartPoint[] {
  const step = values.length > 1 ? (width - 2 * pad) / (values.length - 1) : 0;
  return values.map((value, i) => ({
    x: values.length > 1 ? pad + i * step : width / 2,
    y: chartY(value, values, height, pad, top),
  }));
}

/** The height (y) of `value` on the same scale as chartPoints. */
export function chartY(
  value: number,
  values: readonly number[],
  height: number,
  pad: number,
  top = 0,
): number {
  const largest = Math.max(top, ...values);
  const usableHeight = Math.max(0, height - 2 * pad);
  return pad + usableHeight - (largest > 0 ? (Math.max(0, value) / largest) * usableHeight : 0);
}

/**
 * An SVG path through the points with soft curves (each bend is rounded,
 * but the line never overshoots above the highest point or below 0).
 */
export function smoothPath(points: readonly ChartPoint[]): string {
  if (points.length === 0) return '';
  const round = (n: number) => Math.round(n * 10) / 10;
  let path = `M${round(points[0].x)},${round(points[0].y)}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const middle = (a.x + b.x) / 2;
    // Control points at the same height as the ends: no overshoot.
    path += ` C${round(middle)},${round(a.y)} ${round(middle)},${round(b.y)} ${round(b.x)},${round(b.y)}`;
  }
  return path;
}
