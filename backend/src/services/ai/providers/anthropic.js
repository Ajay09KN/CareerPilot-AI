import { postJson } from './http.js';

/**
 * Anthropic Messages API provider.
 * Provider contract:  complete({ system, messages, maxTokens, temperature, timeoutMs })
 *                     -> { text, truncated, usage }
 */
export function createAnthropicProvider({ apiKey, model, baseUrl, timeoutMs }) {
  const endpoint = `${(baseUrl || 'https://api.anthropic.com').replace(/\/+$/, '')}/v1/messages`;

  return {
    name: 'anthropic',
    model,
    async complete({ system, messages, maxTokens = 4096, temperature, timeoutMs: override }) {
      const body = {
        model,
        max_tokens: maxTokens,
        system,
        messages,
      };
      if (typeof temperature === 'number') body.temperature = temperature;

      const data = await postJson(endpoint, {
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        body,
        timeoutMs: override || timeoutMs,
      });

      const text = (data.content || [])
        .filter((b) => b.type === 'text')
        .map((b) => b.text)
        .join('');
      return { text, truncated: data.stop_reason === 'max_tokens', usage: data.usage };
    },
  };
}
