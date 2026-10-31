import { postJson } from './http.js';

/**
 * OpenAI-compatible Chat Completions provider (OpenAI, OpenRouter, Groq, Ollama, vLLM, LM Studio...).
 */
export function createOpenAIProvider({ apiKey, model, baseUrl, timeoutMs, jsonMode }) {
  const base = (baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const endpoint = `${base}/chat/completions`;
  const isOfficialOpenAI = base.includes('api.openai.com');

  return {
    name: 'openai',
    model,
    async complete({ system, messages, maxTokens = 4096, temperature, json = false, timeoutMs: override }) {
      const body = {
        model,
        messages: [{ role: 'system', content: system }, ...messages],
      };
      // OpenAI's newer models require max_completion_tokens; most compatible servers still use max_tokens.
      if (isOfficialOpenAI) body.max_completion_tokens = maxTokens;
      else body.max_tokens = maxTokens;
      if (typeof temperature === 'number') body.temperature = temperature;
      if (json && jsonMode) body.response_format = { type: 'json_object' };

      const data = await postJson(endpoint, {
        headers: apiKey ? { authorization: `Bearer ${apiKey}` } : {},
        body,
        timeoutMs: override || timeoutMs,
      });

      const choice = data.choices?.[0];
      return {
        text: choice?.message?.content || '',
        truncated: choice?.finish_reason === 'length',
        usage: data.usage,
      };
    },
  };
}
