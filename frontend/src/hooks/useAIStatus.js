import { useEffect, useState } from 'react';
import { get } from '../lib/api';

let cached = null;

/** Whether the server has an AI provider configured. Used to explain disabled AI actions up front. */
export function useAIStatus() {
  const [status, setStatus] = useState(cached);
  useEffect(() => {
    if (cached) return undefined;
    let alive = true;
    get('/meta/ai-status').then((s) => { cached = s; if (alive) setStatus(s); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return status; // null while unknown, otherwise { configured, provider, model }
}
