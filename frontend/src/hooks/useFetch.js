import { useCallback, useEffect, useRef, useState } from 'react';
import { parseError } from '../lib/api';

/**
 * Loads data on mount / when `deps` change.
 *   const { data, loading, error, reload, setData } = useFetch(() => get('/x'), [id]);
 * `error` is a parsed error ({message, retryable, ...}) so views can render <ErrorState onRetry={reload} />.
 */
export function useFetch(fn, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const run = useCallback(async ({ silent = false } = {}) => {
    const id = ++seq.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fnRef.current();
      if (id === seq.current) setState({ data, loading: false, error: null });
      return data;
    } catch (err) {
      if (id === seq.current) setState((s) => ({ data: silent ? s.data : null, loading: false, error: parseError(err) }));
      return null;
    }
  }, []);

  useEffect(() => {
    if (enabled) run();
    else setState((s) => ({ ...s, loading: false }));
    return () => {
      seq.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { ...state, reload: run, refresh: () => run({ silent: true }), setData };
}
