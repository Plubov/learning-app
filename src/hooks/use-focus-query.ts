import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

type QueryResult<T> = { data: T | null; error: { message: string } | null };

type QueryState<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
};

/**
 * A load started this recently is not repeated when the screen comes into
 * view: a tab drawn in advance (beside the open one) loads at once, and
 * swiping to it a moment later should not load it again.
 */
const FRESH_MS = 3000;

/**
 * Runs a Supabase query as soon as the screen is drawn and again whenever
 * it comes into view, so a tab beside the open one is ready before it is
 * swiped to, and returning from an edit screen shows fresh data. While it
 * reloads, the last data stays on screen. `load` must be wrapped in
 * useCallback by the caller, otherwise it would rerun on every render.
 */
export function useFocusQuery<T>(load: () => PromiseLike<QueryResult<T>>): QueryState<T> {
  const [state, setState] = useState<QueryState<T>>({ data: null, error: null, loading: true });
  const mounted = useRef(true);
  // When the current `load` last started (0 = not yet).
  const started = useRef({ load, at: 0 });

  const run = useCallback(() => {
    started.current = { load, at: Date.now() };
    load().then(({ data, error }) => {
      // Results for an older `load` (e.g. another lesson) are dropped.
      if (mounted.current && started.current.load === load) {
        setState({ data, error: error?.message ?? null, loading: false });
      }
    });
  }, [load]);

  useEffect(() => {
    mounted.current = true;
    run();
    return () => {
      mounted.current = false;
    };
  }, [run]);

  useFocusEffect(
    useCallback(() => {
      const { load: last, at } = started.current;
      if (last === load && Date.now() - at < FRESH_MS) return;
      run();
    }, [load, run]),
  );

  return state;
}
