import { css } from 'react-native-reanimated';

/**
 * The 3D motion of the app's rewards (see "Motion" in docs/DESIGN.md):
 * Reanimated CSS keyframes that tilt, flip and spin things in depth and let
 * them fly in and out. Each starts with `perspective`, which gives the
 * rotations their depth (the smaller, the stronger the effect); it must come
 * first in the transform list.
 *
 * Carlos asked for eccentric rewards (2026-12-19), so these are big, but
 * what plays after every answer stays short (under 400 ms) and never blocks
 * a tap; the long ones belong to rare moments (end of a session,
 * achievements). With "reduce motion" the components use a plain fade.
 */

/** A panel or headline that swings up into view, hinged at its bottom edge. */
export const flipUp = css.keyframes({
  '0%': { opacity: 0, transform: [{ perspective: 700 }, { translateY: 36 }, { rotateX: '70deg' }, { scale: 0.92 }] },
  '60%': { opacity: 1, transform: [{ perspective: 700 }, { translateY: -4 }, { rotateX: '-10deg' }, { scale: 1.02 }] },
  '100%': { opacity: 1, transform: [{ perspective: 700 }, { translateY: 0 }, { rotateX: '0deg' }, { scale: 1 }] },
});

/** The same, smaller: a wrong answer's panel comes in without the cheer. */
export const tiltUp = css.keyframes({
  '0%': { opacity: 0, transform: [{ perspective: 700 }, { translateY: 20 }, { rotateX: '35deg' }] },
  '100%': { opacity: 1, transform: [{ perspective: 700 }, { translateY: 0 }, { rotateX: '0deg' }] },
});

/** A medal or trophy that falls from above, spinning twice around its upright axis, and lands with a bounce. */
export const spinDrop = css.keyframes({
  '0%': {
    opacity: 0,
    transform: [{ perspective: 600 }, { translateY: -260 }, { rotateY: '-720deg' }, { scale: 0.4 }],
  },
  '55%': {
    opacity: 1,
    transform: [{ perspective: 600 }, { translateY: 14 }, { rotateY: '25deg' }, { scale: 1.22 }],
  },
  '75%': { opacity: 1, transform: [{ perspective: 600 }, { translateY: -8 }, { rotateY: '-10deg' }, { scale: 0.94 }] },
  '100%': { opacity: 1, transform: [{ perspective: 600 }, { translateY: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
});

/** After landing, it floats and turns a little, over and over (alternate direction). */
export const hover3d = css.keyframes({
  '0%': { transform: [{ perspective: 600 }, { translateY: 0 }, { rotateY: '-16deg' }, { rotateX: '4deg' }] },
  '100%': { transform: [{ perspective: 600 }, { translateY: -8 }, { rotateY: '16deg' }, { rotateX: '-4deg' }] },
});

/** "+N" that flips up out of the counter, grows, and flies off upwards, tumbling away. */
export const gainFly = css.keyframes({
  '0%': { opacity: 0, transform: [{ perspective: 400 }, { translateY: 6 }, { translateX: 0 }, { rotateX: '90deg' }, { rotateZ: '0deg' }, { scale: 0.6 }] },
  '22%': { opacity: 1, transform: [{ perspective: 400 }, { translateY: -10 }, { translateX: 0 }, { rotateX: '0deg' }, { rotateZ: '-6deg' }, { scale: 1.35 }] },
  '45%': { opacity: 1, transform: [{ perspective: 400 }, { translateY: -18 }, { translateX: -4 }, { rotateX: '0deg' }, { rotateZ: '4deg' }, { scale: 1.1 }] },
  '100%': { opacity: 0, transform: [{ perspective: 400 }, { translateY: -56 }, { translateX: -22 }, { rotateX: '-60deg' }, { rotateZ: '-18deg' }, { scale: 0.8 }] },
});

/** "Lucky ×2": flies in from the side spinning like a tossed coin, stays, then spins away. */
export const coinToss = css.keyframes({
  '0%': { opacity: 0, transform: [{ perspective: 500 }, { translateX: 90 }, { translateY: 10 }, { rotateY: '-1080deg' }, { scale: 0.3 }] },
  '22%': { opacity: 1, transform: [{ perspective: 500 }, { translateX: -6 }, { translateY: -4 }, { rotateY: '20deg' }, { scale: 1.35 }] },
  '32%': { opacity: 1, transform: [{ perspective: 500 }, { translateX: 0 }, { translateY: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
  '78%': { opacity: 1, transform: [{ perspective: 500 }, { translateX: 0 }, { translateY: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
  '100%': { opacity: 0, transform: [{ perspective: 500 }, { translateX: -40 }, { translateY: -30 }, { rotateY: '540deg' }, { scale: 0.5 }] },
});

/** A number that went up turns over like a scoreboard card. */
export const scoreFlip = css.keyframes({
  '0%': { transform: [{ perspective: 300 }, { rotateX: '-100deg' }, { scale: 1 }] },
  '60%': { transform: [{ perspective: 300 }, { rotateX: '12deg' }, { scale: 1.12 }] },
  '100%': { transform: [{ perspective: 300 }, { rotateX: '0deg' }, { scale: 1 }] },
});

/** A milestone of the combo (3, 5, 10 in a row): a full spin with a jump. */
export const milestoneSpin = css.keyframes({
  '0%': { transform: [{ perspective: 300 }, { translateY: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
  '45%': { transform: [{ perspective: 300 }, { translateY: -10 }, { rotateY: '200deg' }, { scale: 1.45 }] },
  '100%': { transform: [{ perspective: 300 }, { translateY: 0 }, { rotateY: '360deg' }, { scale: 1 }] },
});

/** The ruby when points come in: it jumps and spins once around its upright axis. */
export const rubySpin = css.keyframes({
  '0%': { transform: [{ perspective: 200 }, { translateY: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
  '40%': { transform: [{ perspective: 200 }, { translateY: -6 }, { rotateY: '180deg' }, { scale: 1.4 }] },
  '100%': { transform: [{ perspective: 200 }, { translateY: 0 }, { rotateY: '360deg' }, { scale: 1 }] },
});

/** A card that swings in from the left, turned away, and faces the viewer as it lands. */
export const swingFromLeft = css.keyframes({
  '0%': { opacity: 0, transform: [{ perspective: 600 }, { translateX: -140 }, { rotateY: '-75deg' }, { scale: 0.8 }] },
  '65%': { opacity: 1, transform: [{ perspective: 600 }, { translateX: 6 }, { rotateY: '10deg' }, { scale: 1.04 }] },
  '100%': { opacity: 1, transform: [{ perspective: 600 }, { translateX: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
});

/** The same from the right. */
export const swingFromRight = css.keyframes({
  '0%': { opacity: 0, transform: [{ perspective: 600 }, { translateX: 140 }, { rotateY: '75deg' }, { scale: 0.8 }] },
  '65%': { opacity: 1, transform: [{ perspective: 600 }, { translateX: -6 }, { rotateY: '-10deg' }, { scale: 1.04 }] },
  '100%': { opacity: 1, transform: [{ perspective: 600 }, { translateX: 0 }, { rotateY: '0deg' }, { scale: 1 }] },
});

/** A card that tumbles in from below the screen, end over end. */
export const tumbleIn = css.keyframes({
  '0%': { opacity: 0, transform: [{ perspective: 600 }, { translateY: 220 }, { rotateX: '-260deg' }, { scale: 0.6 }] },
  '60%': { opacity: 1, transform: [{ perspective: 600 }, { translateY: -12 }, { rotateX: '14deg' }, { scale: 1.06 }] },
  '100%': { opacity: 1, transform: [{ perspective: 600 }, { translateY: 0 }, { rotateX: '0deg' }, { scale: 1 }] },
});

/** A plain fade for "reduce motion". */
export const fadeIn = css.keyframes({ '0%': { opacity: 0 }, '100%': { opacity: 1 } });

/**
 * A ruby that comes alive: it jumps, turns over twice around its upright
 * axis while tipping towards the viewer, and lands with a small squash.
 */
export const rubyFlip = css.keyframes({
  '0%': { transform: [{ perspective: 220 }, { translateY: 0 }, { rotateY: '0deg' }, { rotateX: '0deg' }, { scale: 1 }] },
  '35%': { transform: [{ perspective: 220 }, { translateY: -10 }, { rotateY: '400deg' }, { rotateX: '25deg' }, { scale: 1.5 }] },
  '70%': { transform: [{ perspective: 220 }, { translateY: 2 }, { rotateY: '700deg' }, { rotateX: '-10deg' }, { scale: 0.9 }] },
  '100%': { transform: [{ perspective: 220 }, { translateY: 0 }, { rotateY: '720deg' }, { rotateX: '0deg' }, { scale: 1 }] },
});

/** How many directions a burst of rubies can fly in. */
export const BURST_DIRECTIONS = 12;

/**
 * Small rubies bursting out of a point, one keyframe sequence per direction
 * (evenly round the circle, slightly upwards): each flies out spinning in
 * depth, arcs down a little and fades. Made once, when the app loads.
 */
export const rubyBursts = Array.from({ length: BURST_DIRECTIONS }, (_, i) => {
  const angle = (i / BURST_DIRECTIONS) * Math.PI * 2 - Math.PI / 2;
  const x = Math.cos(angle);
  const y = Math.sin(angle) - 0.35; // a little upwards overall
  const spin = i % 2 === 0 ? 1 : -1;
  return css.keyframes({
    '0%': {
      opacity: 0,
      transform: [{ perspective: 300 }, { translateX: 0 }, { translateY: 0 }, { rotateY: '0deg' }, { rotateX: '0deg' }, { scale: 0.3 }],
    },
    '15%': {
      opacity: 1,
      transform: [{ perspective: 300 }, { translateX: x * 30 }, { translateY: y * 30 }, { rotateY: `${spin * 180}deg` }, { rotateX: '40deg' }, { scale: 1.2 }],
    },
    '70%': {
      opacity: 1,
      transform: [{ perspective: 300 }, { translateX: x * 85 }, { translateY: y * 85 + 10 }, { rotateY: `${spin * 620}deg` }, { rotateX: '-30deg' }, { scale: 1 }],
    },
    '100%': {
      opacity: 0,
      transform: [{ perspective: 300 }, { translateX: x * 100 }, { translateY: y * 100 + 40 }, { rotateY: `${spin * 900}deg` }, { rotateX: '60deg' }, { scale: 0.5 }],
    },
  });
});

/** A panel leaving: it tips back into the screen and flies off upwards. */
export const flyAway = css.keyframes({
  '0%': { opacity: 1, transform: [{ perspective: 700 }, { translateY: 0 }, { rotateX: '0deg' }, { scale: 1 }] },
  '100%': { opacity: 0, transform: [{ perspective: 700 }, { translateY: -240 }, { rotateX: '65deg' }, { scale: 0.6 }] },
});
