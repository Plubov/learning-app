/**
 * What a session's progress bar shows: a session counts as begun the moment
 * it starts, so the bar starts a little filled instead of empty ("endowed
 * progress": a goal already under way is more likely to be finished). It
 * still reaches 100 % only at the end. Display only; nothing is counted
 * with it.
 * @param done pages or questions finished
 * @param total pages or questions in the session
 */
export function endowedProgress(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, (done + 1) / (total + 1)));
}
