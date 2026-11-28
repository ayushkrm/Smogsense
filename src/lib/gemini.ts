import { PLAN_SCHEMA, SYSTEM_PROMPT, buildAskPrompt, buildContext, buildPlanPrompt } from './prompt.js';
import { parsePlan, sanitizeProfile, sanitizeSnapshot } from './validate.js';
import type { Plan } from './types.js';

export interface AdviseResult { status: number; body: { plan?: Plan; answer?: string; error?: string } }

interface Env { apiKey?: string; model?: string; fetchImpl?: typeof fetch }

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

async function callGemini(env: Required<Pick<Env, 'apiKey' | 'model'>> & Env, prompt: string, json: boolean): Promise<string> {
  const f = env.fetchImpl ?? fetch;
  const res = await f(`${ENDPOINT}/${encodeURIComponent(env.model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: json
        ? { temperature: 0.4, maxOutputTokens: 2048, responseMimeType: 'application/json', responseSchema: PLAN_SCHEMA }
        : { temperature: 0.4, maxOutputTokens: 400 },
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new Error('Empty response');
  return text;
}

/** Framework-agnostic handler: validates input, grounds prompt in live data, calls Gemini. */
export async function advise(body: unknown, env: Env): Promise<AdviseResult> {
  if (typeof body !== 'object' || body === null) return { status: 400, body: { error: 'Invalid body' } };
  const b = body as Record<string, unknown>;
  const snap = sanitizeSnapshot(b.snapshot);
  if (!snap) return { status: 400, body: { error: 'Invalid air-quality snapshot' } };
  const profile = sanitizeProfile(b.profile);
  if (!env.apiKey) return { status: 503, body: { error: 'GenAI not configured' } };
  const cfg = { ...env, apiKey: env.apiKey, model: env.model || 'gemini-2.5-flash' };
  const ctx = buildContext(snap, profile);

  try {
    if (b.mode === 'ask') {
      const q = typeof b.question === 'string' ? b.question.replace(/\p{Cc}/gu, ' ').trim().slice(0, 300) : '';
      if (q.length < 3) return { status: 400, body: { error: 'Question too short' } };
      const answer = (await callGemini(cfg, buildAskPrompt(ctx, q), false)).trim().slice(0, 1500);
      return { status: 200, body: { answer } };
    }
    const text = await callGemini(cfg, buildPlanPrompt(ctx), true);
    const plan = parsePlan(JSON.parse(text));
    if (!plan) return { status: 502, body: { error: 'Malformed model output' } };
    return { status: 200, body: { plan } };
  } catch {
    return { status: 502, body: { error: 'GenAI request failed' } };
  }
}
