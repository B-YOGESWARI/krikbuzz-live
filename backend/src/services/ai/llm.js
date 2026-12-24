import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

export class LlmUnavailableError extends Error {}

/**
 * Thin, dependency-free LLM client.
 *  - gemini : Google Generative Language REST API
 *  - openai : any OpenAI-compatible endpoint (Groq, OpenRouter, Together, ...)
 *  - none   : AI disabled; callers fall back to deterministic behaviour
 * A simple circuit breaker stops hammering a failing provider so the core
 * app (scores, sockets) is never slowed down by AI outages.
 */
const breaker = { failures: 0, openUntil: 0 };
let override = null; // test hook

export function setLlmOverride(fn) {
  override = fn;
}

export function llmStatus() {
  return {
    provider: override ? 'override' : env.llmProvider,
    model: env.llmProvider === 'gemini' ? env.geminiModel : env.llmProvider === 'openai' ? env.openaiModel : null,
    breakerOpen: Date.now() < breaker.openUntil,
    consecutiveFailures: breaker.failures,
  };
}

export function llmEnabled() {
  if (override) return true;
  if (env.llmProvider === 'gemini') return Boolean(env.geminiApiKey);
  if (env.llmProvider === 'openai') return Boolean(env.openaiApiKey);
  return false;
}

async function callGemini({ system, prompt, json, maxTokens, temperature, signal }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.geminiApiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });
  if (!res.ok) throw new Error(`gemini http ${res.status}`);
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  if (!text) throw new Error('gemini empty response');
  return text;
}

async function callOpenAiCompatible({ system, prompt, json, maxTokens, temperature, signal }) {
  const res = await fetch(`${env.openaiBaseUrl}/chat/completions`, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.openaiApiKey}` },
    body: JSON.stringify({
      model: env.openaiModel,
      temperature,
      max_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`llm http ${res.status}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('llm empty response');
  return text;
}

export async function llmGenerate({ system, prompt, json = false, maxTokens = 200, temperature = 0.4, timeoutMs = env.aiTimeoutMs }) {
  if (override) return override({ system, prompt, json });
  if (!llmEnabled()) throw new LlmUnavailableError('LLM disabled');
  if (Date.now() < breaker.openUntil) throw new LlmUnavailableError('LLM circuit open');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const fn = env.llmProvider === 'gemini' ? callGemini : callOpenAiCompatible;
    const text = await fn({ system, prompt, json, maxTokens, temperature, signal: ctrl.signal });
    breaker.failures = 0;
    return text;
  } catch (err) {
    breaker.failures += 1;
    if (breaker.failures >= 5) {
      breaker.openUntil = Date.now() + 30_000;
      logger.warn('llm circuit opened for 30s', { error: err.message });
    }
    throw new LlmUnavailableError(err.name === 'AbortError' ? 'LLM timeout' : err.message);
  } finally {
    clearTimeout(timer);
  }
}

/** Parse a JSON object from an LLM response (tolerates ```json fences). */
export function parseJsonLoose(text) {
  const cleaned = String(text).replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('no JSON object in response');
  return JSON.parse(cleaned.slice(start, end + 1));
}
