import type { AirSnapshot, Plan, Profile } from './types.js';

async function post<T>(body: unknown): Promise<T> {
  const res = await fetch('/api/advise', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const requestPlan = (snapshot: AirSnapshot, profile: Profile) =>
  post<{ plan: Plan }>({ mode: 'plan', snapshot, profile }).then((d) => d.plan);

export const askQuestion = (snapshot: AirSnapshot, profile: Profile, question: string) =>
  post<{ answer: string }>({ mode: 'ask', snapshot, profile, question }).then((d) => d.answer);
