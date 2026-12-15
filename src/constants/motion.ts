/**
 * The app's motion values, used by every animation so they feel alike (see
 * "Motion" in docs/DESIGN.md). Durations are in milliseconds; curves are
 * cubic-bezier control points.
 */

export const Duration = {
  /** Pressing down on anything tappable. */
  press: 110,
  /** Letting go: a little slower than pressing, so it settles. */
  release: 160,
  /** Small state changes: a chip, a highlight, a fade. */
  small: 180,
  /** Something new coming in: a page, a card. */
  enter: 280,
  /** Something leaving. */
  exit: 200,
  /** A progress bar growing to its new length. */
  progress: 400,
} as const;

/** Strong ease-out: fast start, soft landing. The default for UI. */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** For things moving across the screen. */
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;

/** How far a pressed element shrinks and fades. */
export const Press = {
  scale: 0.97,
  /** Small, round controls (tab icons, steppers) shrink a little more. */
  smallScale: 0.92,
  opacity: 0.88,
} as const;

/**
 * Springs for things that pop or settle, as Apple's two parameters
 * (duration and how much it bounces: 1 = none).
 */
export const Spring = {
  /** Settles without overshoot. */
  settle: { duration: 400, dampingRatio: 1 },
  /** A small, happy bounce: right answers, celebrations. */
  pop: { duration: 450, dampingRatio: 0.55 },
} as const;
