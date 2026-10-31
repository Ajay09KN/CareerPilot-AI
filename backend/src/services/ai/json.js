/**
 * Extract a JSON value from an LLM reply that may be wrapped in markdown fences or prose.
 * Throws if nothing parseable is found.
 */
export function extractJson(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Empty response');
  let t = text.trim();

  const fenced = t.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fenced) t = fenced[1].trim();

  try {
    return JSON.parse(t);
  } catch {
    /* fall through to balanced scan */
  }

  const start = t.search(/[{[]/);
  if (start === -1) throw new Error('No JSON object found');

  const open = t[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < t.length; i += 1) {
    const ch = t[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return JSON.parse(t.slice(start, i + 1));
    }
  }
  throw new Error('Unterminated JSON (the response may have been cut off)');
}

/** Human-readable zod issue summary used in the repair prompt. */
export function summarizeIssues(error, limit = 8) {
  const issues = error?.issues || [];
  return issues
    .slice(0, limit)
    .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('; ');
}
