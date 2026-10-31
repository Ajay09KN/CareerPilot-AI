import { Notice } from '../ui/Feedback';
import { useAIStatus } from '../../hooks/useAIStatus';

/** Shown on AI-powered pages when the server has no AI provider key. */
export function AIStatusNotice() {
  const s = useAIStatus();
  if (!s || s.configured) return null;
  return (
    <Notice tone="warn" className="mb-6">
      AI features are not configured on this server yet, so generating content will fail with an error. An administrator needs to set <code className="rounded bg-surface-2 px-1">AI_PROVIDER</code> and <code className="rounded bg-surface-2 px-1">AI_API_KEY</code> in the backend environment. Everything else keeps working.
    </Notice>
  );
}
