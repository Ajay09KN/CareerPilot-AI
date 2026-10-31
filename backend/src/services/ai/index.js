import { env } from '../../config/env.js';
import { createAnthropicProvider } from './providers/anthropic.js';
import { createOpenAIProvider } from './providers/openai.js';
import { aiInvalidOutput, aiNotConfigured, AIError } from './errors.js';
import { extractJson, summarizeIssues } from './json.js';
import { createGeminiProvider } from './providers/gemini.js';

/**
 * Provider-agnostic AI facade.
 *
 *   generateStructured({ feature, system, prompt, schema })  -> { data, meta }
 *   chatCompletion({ system, messages })                     -> { text, meta }
 *
 * To add a provider, implement `complete()` (see providers/*.js) and register it in `buildProvider`.
 * Feature code never talks to a provider directly.
 *
 * Failures are surfaced as AIError. This module NEVER substitutes made-up content for a failed call.
 */

const JSON_RULES = [
  'OUTPUT FORMAT: Reply with exactly one valid JSON object and nothing else.',
  'No markdown fences, no comments, no trailing commas. Use double quotes. Escape newlines inside strings.',
  'Follow the field names and types in the template exactly. Use [] for empty lists, never null.',
].join('\n');

let override = null; // injected provider (tests)
let cached = null;

function buildProvider() {
  const { provider, apiKey, model, baseUrl, timeoutMs, jsonMode } = env.ai;
  const isLocalOpenAI = provider === 'openai' && /localhost|127\.0\.0\.1|host\.docker\.internal/.test(baseUrl || '');
  if (!apiKey && !isLocalOpenAI) throw aiNotConfigured();

  switch (provider) {
    case 'anthropic':
      return createAnthropicProvider({ apiKey, model, baseUrl, timeoutMs });
    case 'openai':
      return createOpenAIProvider({ apiKey, model, baseUrl, timeoutMs, jsonMode });
    case 'gemini':
      return createGeminiProvider({ apiKey, model, baseUrl, timeoutMs});
    default:
      throw new AIError(`Unknown AI_PROVIDER "${provider}". Supported: anthropic, openai.`, {
        status: 503,
        code: 'AI_NOT_CONFIGURED',
        retryable: false,
      });
  }
}

export function getProvider() {
  if (override) return override;
  if (!cached) cached = buildProvider();
  return cached;
}

/** Tests inject a fake provider here. Pass null to reset. */
export function setProvider(p) {
  override = p;
  cached = null;
}

export function getAIStatus() {
  if (override) return { configured: true, provider: override.name, model: override.model };
  const { provider, apiKey, model, baseUrl } = env.ai;
  const isLocalOpenAI = provider === 'openai' && /localhost|127\.0\.0\.1/.test(baseUrl || '');
  return { configured: Boolean(apiKey) || isLocalOpenAI, provider, model };
}

function validate(text, schema) {
  const json = extractJson(text);
  const result = schema.safeParse(json);
  if (!result.success) {
    const err = new Error(summarizeIssues(result.error));
    err.isValidation = true;
    throw err;
  }
  return result.data;
}

export async function generateStructured({
  feature,
  system,
  prompt,
  schema,
  maxTokens = 6000,
  temperature = 0.4,
  timeoutMs,
}) {
  const provider = getProvider();
  const sys = `${system}\n\n${JSON_RULES}`;
  const messages = [{ role: 'user', content: prompt }];
  const call = (msgs) =>
    provider.complete({ system: sys, messages: msgs, maxTokens, temperature, json: true, timeoutMs });

  const first = await call(messages);
  if (first.truncated) {
    throw aiInvalidOutput('The AI response was too long and got cut off. Please try again.');
  }

  try {
    return { data: validate(first.text, schema), meta: { provider: provider.name, model: provider.model, feature } };
  } catch (firstError) {
    // One repair attempt: show the model its own output and what was wrong with it.
    const repairMessages = [
      ...messages,
      { role: 'assistant', content: String(first.text || '').slice(0, 24000) },
      {
        role: 'user',
        content:
          `Your previous reply could not be used (${firstError.message}). ` +
          'Reply again with ONLY the complete, corrected JSON object that matches the template.',
      },
    ];
    const second = await call(repairMessages);
    if (second.truncated) throw aiInvalidOutput('The AI response was too long and got cut off. Please try again.');
    try {
      return {
        data: validate(second.text, schema),
        meta: { provider: provider.name, model: provider.model, feature, repaired: true },
      };
    } catch {
      console.warn(`[ai] ${feature}: output failed validation after repair attempt`);
      throw aiInvalidOutput();
    }
  }
}

export async function chatCompletion({ system, messages, maxTokens = 1500, temperature = 0.6, timeoutMs }) {
  const provider = getProvider();
  const res = await provider.complete({ system, messages, maxTokens, temperature, timeoutMs });
  const text = String(res.text || '').trim();
  if (!text) throw aiInvalidOutput('The AI returned an empty reply. Please try again.');
  return { text, meta: { provider: provider.name, model: provider.model, truncated: res.truncated } };
}
