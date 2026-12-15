import { createContext, useContext } from 'react';

/**
 * Lets a sideways-scrolling part of a tab (the course carousel) stop the
 * swipe between tabs while a finger is on it, so only that part moves.
 * The tabs layout provides it: `hold()` switches tab swiping off, and
 * lifting the finger anywhere switches it back on.
 */
export const SwipeLock = createContext<{ hold: () => void } | null>(null);

/**
 * Props for a View around a sideways-scrolling area: a touch that starts
 * inside it does not swipe the tabs. Empty outside the tabs.
 */
export function useHoldTabSwipe() {
  const lock = useContext(SwipeLock);
  return lock ? { onTouchStart: lock.hold } : {};
}
