import { postJson } from './http.js';

export function createGeminiProvider({ apiKey, model, baseUrl, timeoutMs }) {
  const base = (baseUrl || 'https://generativelanguage.googleapis.com/v1beta')
    .replace(/\/+$/, '');

  const endpoint = `${base}/models/${model}:generateContent`;

  return {
    name: 'gemini',
    model,

    async complete({
      system,
      messages,
      maxTokens = 4096,
      temperature,
      json = false,
      timeoutMs: override,
    }) {
      const contents = messages.map((message) => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(message.content ?? '') }],
      }));

      const generationConfig = {
        maxOutputTokens: maxTokens,
      };

      if (typeof temperature === 'number') {
        generationConfig.temperature = temperature;
      }

      if (json) {
        generationConfig.responseMimeType = 'application/json';
      }

      const body = {
        systemInstruction: {
          parts: [{ text: system }],
        },
        contents,
        generationConfig,
      };

      const data = await postJson(endpoint, {
        headers: {
          'x-goog-api-key': apiKey,
        },
        body,
        timeoutMs: override || timeoutMs,
      });

      const candidate = data.candidates?.[0];
      const text = (candidate?.content?.parts || [])
        .map((part) => part.text || '')
        .join('');

      return {
        text,
        truncated: candidate?.finishReason === 'MAX_TOKENS',
        usage: data.usageMetadata,
      };
    },
  };
}