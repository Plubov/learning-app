/**
 * Elastic page ends for the web version: pulled past its end, a page
 * stretches a little and settles back, as in Android's own apps. The
 * installed app gets this from the phone; a browser does not do it for
 * areas that scroll inside a page.
 */
import { Duration, EASE_OUT } from '@/constants/motion';

/** The most a page can stretch, as a share of its visible size. */
const MAX_STRETCH = 0.12;
/** How much of the finger's way the page follows at first. */
const FOLLOW = 0.55;
/** A page arriving at its end slower than this (px per ms) does not bounce. */
const MIN_ARRIVAL_SPEED = 0.4;

/**
 * How much to stretch (0 = none) for a pull of `pull` px on a page whose
 * visible part is `size` px: follows the finger at first, then resists more
 * and more, never reaching MAX_STRETCH.
 */
export function stretchFor(pull: number, size: number): number {
  if (pull <= 0 || size <= 0) return 0;
  const limit = size * MAX_STRETCH;
  return (MAX_STRETCH * pull * FOLLOW) / (pull * FOLLOW + limit);
}

type Options = {
  axis: 'x' | 'y';
  /** Receives the touches. */
  area: HTMLElement;
  /** The element that stretches. */
  page: HTMLElement;
  /** Can the page be pulled this way now? `back`: finger to the right or down. */
  atEnd: (back: boolean) => boolean;
  /** Scrolls the page by hand (see `ours`). */
  scrollBy?: (px: number) => void;
};

/**
 * Makes `page` stretch when a finger pulls it past its end. Returns the
 * function that undoes it, and `bounce` for a page arriving at speed.
 */
function attachElastic({ axis, area, page, atEnd, scrollBy }: Options) {
  const along = (touch: Touch) => (axis === 'x' ? touch.clientX : touch.clientY);
  const across = (touch: Touch) => (axis === 'x' ? touch.clientY : touch.clientX);
  const size = () => (axis === 'x' ? area.clientWidth : area.clientHeight);

  let start: { along: number; across: number } | null = null;
  let last = 0;
  let decided = false; // the finger moves along our axis
  // The browser leaves a touch to us once we took its first move: finger back
  // from a pull, we scroll the page ourselves until it lifts.
  let ours = false;
  let pull: { from: number; back: boolean } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function stretch(amount: number, back: boolean, ms: number) {
    clearTimeout(timer);
    // The end that was reached stays in place; the rest follows the finger.
    const origin = back ? '0%' : '100%';
    page.style.transformOrigin = axis === 'x' ? `${origin} 50%` : `50% ${origin}`;
    page.style.transition = ms > 0 ? `transform ${ms}ms cubic-bezier(${EASE_OUT.join(',')})` : 'none';
    page.style.transform = `scale${axis.toUpperCase()}(${1 + amount})`;
  }
  function settle(back: boolean) {
    stretch(0, back, Duration.progress);
    // Without a transform the page is drawn sharply again.
    timer = setTimeout(clear, Duration.progress);
  }
  function clear() {
    clearTimeout(timer);
    page.style.transform = '';
    page.style.transition = '';
    page.style.transformOrigin = '';
  }

  function onStart(event: TouchEvent) {
    if (pull) settle(pull.back);
    pull = null;
    decided = false;
    ours = false;
    const touch = event.touches[0];
    start = event.touches.length === 1 ? { along: along(touch), across: across(touch) } : null;
    last = along(touch);
  }
  function onMove(event: TouchEvent) {
    if (!start) return;
    const touch = event.touches[0];
    const now = along(touch);
    if (!decided) {
      const way = Math.abs(now - start.along);
      const side = Math.abs(across(touch) - start.across);
      if (way === side) return;
      if (way < side) {
        start = null; // the other direction: not ours until the next touch
        return;
      }
      decided = true;
    }
    const back = now > last;
    if (!pull && now !== last && atEnd(back)) pull = { from: last, back };
    const moved = last - now;
    last = now;
    if (!pull) {
      if (ours && event.cancelable) {
        event.preventDefault(); // or the browser might scroll as well
        scrollBy?.(moved);
      }
      return;
    }
    if (!atEnd(pull.back)) {
      // The browser is already scrolling away from the end.
      settle(pull.back);
      pull = null;
      return;
    }
    const distance = pull.back ? now - pull.from : pull.from - now;
    if (distance <= 0) {
      // Pulled back to where it began: the page scrolls normally again.
      clear();
      pull = null;
      if (ours && event.cancelable) {
        event.preventDefault();
        scrollBy?.(distance);
      }
      return;
    }
    if (event.cancelable) {
      event.preventDefault();
      ours = true;
    }
    stretch(stretchFor(distance, size()), pull.back, 0);
  }
  function onEnd() {
    if (pull) settle(pull.back);
    pull = null;
    start = null;
  }

  area.addEventListener('touchstart', onStart, { passive: true });
  area.addEventListener('touchmove', onMove, { passive: false });
  area.addEventListener('touchend', onEnd);
  area.addEventListener('touchcancel', onEnd);
  return {
    touching: () => start !== null,
    bounce(speed: number, back: boolean) {
      stretch(stretchFor(speed * 40, size()), back, Duration.press);
      timer = setTimeout(() => settle(back), Duration.press);
    },
    detach() {
      clear();
      area.removeEventListener('touchstart', onStart);
      area.removeEventListener('touchmove', onMove);
      area.removeEventListener('touchend', onEnd);
      area.removeEventListener('touchcancel', onEnd);
    },
  };
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Safari on iPhone and iPad already does this for everything that scrolls. */
const bouncesItself = () => CSS.supports('-webkit-touch-callout', 'none');

/** The bottom of a scrolling page. The top is left to the browser (pull to refresh). */
export function elasticBottom(scroller: HTMLElement): () => void {
  const page = scroller.firstElementChild;
  if (!(page instanceof HTMLElement) || reducedMotion() || bouncesItself()) return () => {};
  const atBottom = () => scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
  const elastic = attachElastic({
    axis: 'y',
    area: scroller,
    page,
    atEnd: (back) => !back && atBottom(),
    scrollBy: (px) => (scroller.scrollTop += px),
  });

  // A page flung to its end bounces with the speed it arrives at.
  let before = { top: scroller.scrollTop, time: 0 };
  let touched = 0;
  const onTouch = () => (touched = performance.now());
  function onScroll() {
    const now = { top: scroller.scrollTop, time: performance.now() };
    const speed = (now.top - before.top) / Math.max(1, now.time - before.time);
    const flung = now.time - before.time < 100 && now.time - touched < 4000 && !elastic.touching();
    before = now;
    if (flung && speed > MIN_ARRIVAL_SPEED && atBottom()) elastic.bounce(speed, false);
  }
  scroller.addEventListener('touchend', onTouch);
  scroller.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    elastic.detach();
    scroller.removeEventListener('touchend', onTouch);
    scroller.removeEventListener('scroll', onScroll);
  };
}

/** Pages side by side: the first one pulled to the right, the last one to the left. */
export function elasticSides(
  area: HTMLElement,
  page: HTMLElement,
  atEnd: (back: boolean) => boolean,
): () => void {
  if (reducedMotion()) return () => {};
  return attachElastic({ axis: 'x', area, page, atEnd }).detach;
}
