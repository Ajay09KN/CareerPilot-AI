import { AIError, aiErrorFromStatus } from '../errors.js';

/** fetch with a hard timeout; converts network failures into AIErrors. Never logs payloads. */
export async function postJson(url, { headers, body, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new AIError('The AI service took too long to respond. Please try again.', {
        status: 504,
        code: 'AI_TIMEOUT',
        retryable: true,
      });
    }
    throw new AIError('Could not reach the AI service. Please check your connection and try again.', {
      status: 503,
      code: 'AI_UNAVAILABLE',
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    // Drain body but do not forward or log it.
    await res.text().catch(() => '');
    throw aiErrorFromStatus(res.status);
  }
  try {
    return await res.json();
  } catch {
    throw new AIError('The AI service returned an unreadable response.', {
      status: 502,
      code: 'AI_INVALID_OUTPUT',
      retryable: true,
    });
  }
}
