import type { VercelRequest, VercelResponse } from '@vercel/node';
import { advise } from '../src/lib/gemini.js';

// Best-effort per-instance rate limit: 20 requests / minute / IP.
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  h.n += 1;
  return h.n > 20;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const ip = String(req.headers['x-forwarded-for'] ?? 'anon').split(',')[0].trim();
  if (limited(ip)) return res.status(429).json({ error: 'Too many requests, slow down' });
  if (JSON.stringify(req.body ?? {}).length > 20_000) return res.status(413).json({ error: 'Payload too large' });

  const out = await advise(req.body, { apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL });
  return res.status(out.status).json(out.body);
}
