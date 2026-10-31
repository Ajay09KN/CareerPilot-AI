import { useCallback, useRef, useState } from 'react';
import { parseError } from '../lib/api';

/**
 * Wraps a mutation: tracks loading + parsed error, prevents double submits.
 *   const [save, { loading, error }] = useAction((body) => put('/profile', body));
 *   const result = await save(body)   // resolves with the value, or null if it failed (error is set)
 */
export function useAction(fn) {
  const [state, setState] = useState({ loading: false, error: null });
  const busy = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async (...args) => {
    if (busy.current) return null;
    busy.current = true;
    setState({ loading: true, error: null });
    try {
      const out = await fnRef.current(...args);
      setState({ loading: false, error: null });
      return out ?? true;
    } catch (err) {
      setState({ loading: false, error: parseError(err) });
      return null;
    } finally {
      busy.current = false;
    }
  }, []);

  const reset = useCallback(() => setState({ loading: false, error: null }), []);
  return [run, { ...state, reset }];
}
