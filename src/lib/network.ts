/**
 * Small helpers for weak or missing connections. The browser knows when it
 * is offline (`navigator.onLine`); on a phone app it is treated as online
 * and a request simply fails or times out.
 */

/** False only when the device is known to be offline. */
export function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * The promise, or a rejection after `ms` milliseconds: a request on a weak
 * connection can hang for minutes, and some things (an AI check) are not
 * worth waiting that long for. The request itself still runs on.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (reason: unknown) => {
        clearTimeout(timer);
        reject(reason);
      },
    );
  });
}
