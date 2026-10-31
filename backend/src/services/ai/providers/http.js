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
    const responseText = await res.text().catch(() => '');

    let providerMessage = '';

    try {
      const parsed = JSON.parse(responseText);
      providerMessage = parsed?.error?.message || '';
    } catch {
      // The provider did not return a JSON error.
    }

    // Log diagnostic details, never the API key or request payload.
    console.error(
      `[ai] Provider request failed: HTTP ${res.status}` +
      (providerMessage
        ? ` - ${providerMessage.slice(0, 500)}`
        : ''),
    );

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
