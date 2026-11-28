import { describe, expect, it, vi } from 'vitest';
import { aqiBand, bestWindow, cigarettesEquivalent, smogTrapRisk, worstHour } from './aqi.js';
import { offlinePlan } from './fallback.js';
import { advise } from './gemini.js';
import { commuteImpact, indoorRiskScore } from './impact.js';
import { sliceNext24 } from './openMeteo.js';
import { buildContext } from './prompt.js';
import { parsePlan, sanitizeProfile, sanitizeSnapshot } from './validate.js';
import type { AirSnapshot, Profile } from './types.js';

const hours = (vals: number[], startHour = 0) =>
  vals.map((aqi, i) => ({ time: `2026-11-28T${String(startHour + i).padStart(2, '0')}:00`, aqi, pm25: aqi / 2 }));

const snap: AirSnapshot = {
  place: { name: 'Delhi', lat: 28.6, lon: 77.2, country: 'India' },
  fetchedAt: '2026-11-28T08:00',
  current: { aqi: 320, pm25: 180, pm10: 300, no2: 60, o3: 20, so2: 10, co: 1500 },
  weather: { tempC: 9, humidity: 80, windKmh: 3 },
  hourly: hours([300, 290, 280, 250, 200, 180, 170, 160, 190, 220, 260, 300, 340, 350], 8),
};
const profile: Profile = sanitizeProfile({ commuteMode: 'diesel_car', commuteKm: 10, commuteDays: 5, hasChildren: true, cookingFuel: 'biomass_kerosene', heating: 'wood_coal' });

describe('aqi', () => {
  it('maps AQI to bands', () => {
    expect(aqiBand(30).label).toBe('Good');
    expect(aqiBand(151).label).toBe('Unhealthy');
    expect(aqiBand(999).level).toBe('severe');
    expect(aqiBand(NaN).label).toBe('Good');
  });
  it('computes cigarette equivalent', () => {
    expect(cigarettesEquivalent(22)).toBe(1);
    expect(cigarettesEquivalent(-5)).toBe(0);
  });
  it('finds cleanest daytime window', () => {
    const w = bestWindow(snap.hourly);
    expect(w).toMatchObject({ start: '2026-11-28T14:00', end: '2026-11-28T16:00', avgAqi: 165 });
  });
  it('skips windows with missing data and outside daytime', () => {
    const pts = [...hours([10, 10], 2), { time: '2026-11-28T10:00', aqi: null, pm25: null }, ...hours([50, 60], 11)];
    expect(bestWindow(pts)?.start).toBe('2026-11-28T11:00');
  });
  it('finds worst hour', () => expect(worstHour(snap.hourly)?.aqi).toBe(350));
  it('detects smog trap', () => {
    expect(smogTrapRisk({ tempC: 8, windKmh: 2, humidity: 90 })).toBe('high');
    expect(smogTrapRisk({ tempC: 30, windKmh: 20, humidity: 40 })).toBe('low');
  });
});

describe('impact', () => {
  it('computes commute emissions and swap', () => {
    const c = commuteImpact({ commuteMode: 'diesel_car', commuteKm: 10, commuteDays: 5 });
    expect(c.weeklyKm).toBe(100);
    expect(c.weeklyCo2Kg).toBe(16.5);
    expect(c.bestSwap).toBe('metro');
    expect(c.swapCo2SavedKgPerMonth).toBeGreaterThan(60);
  });
  it('suggests cycling for short trips and nothing for WFH', () => {
    expect(commuteImpact({ commuteMode: 'petrol_car', commuteKm: 3, commuteDays: 5 }).bestSwap).toBe('cycle_walk');
    expect(commuteImpact({ commuteMode: 'wfh', commuteKm: 10, commuteDays: 5 }).weeklyKm).toBe(0);
  });
  it('scores indoor risk within 0-100', () => {
    expect(indoorRiskScore(profile, 500)).toBe(95);
    expect(indoorRiskScore({ ...profile, cookingFuel: 'electric', heating: 'none', hasPurifier: true }, 10)).toBe(0);
  });
});

describe('validation', () => {
  it('sanitizes hostile profile input', () => {
    const p = sanitizeProfile({ householdSize: 1e9, commuteMode: 'rocket', hasChildren: 'yes', commuteKm: -4 });
    expect(p).toMatchObject({ householdSize: 20, commuteMode: 'bus', hasChildren: false, commuteKm: 0 });
  });
  it('rejects invalid snapshot and trims fields', () => {
    expect(sanitizeSnapshot({})).toBeNull();
    expect(sanitizeSnapshot({ ...snap, place: { lat: 999, lon: 0 } })).toBeNull();
    const s = sanitizeSnapshot({ ...snap, place: { ...snap.place, name: 'x'.repeat(500) }, hourly: [...snap.hourly, { time: 'bad', aqi: 1 }] });
    expect(s?.place.name.length).toBe(80);
    expect(s?.hourly.length).toBe(snap.hourly.length);
  });
  it('parses model plan defensively', () => {
    expect(parsePlan({ summary: '' })).toBeNull();
    const p = parsePlan({ summary: 'ok', riskLevel: 'weird', routine: [{ time: '9am', activity: 'a', why: 'b' }], indoorHacks: 'nope' });
    expect(p?.riskLevel).toBe('moderate');
    expect(p?.indoorHacks).toEqual([]);
  });
});

describe('openMeteo', () => {
  it('slices next 24h from current time', () => {
    const time = Array.from({ length: 48 }, (_, i) => `2026-11-28T00:00`.replace('28T00', `${28 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}`));
    const out = sliceNext24({ time, us_aqi: time.map((_, i) => i), pm2_5: time.map(() => 1) }, '2026-11-28T10:15');
    expect(out).toHaveLength(24);
    expect(out[0]).toMatchObject({ time: '2026-11-28T10:00', aqi: 10 });
  });
});

describe('prompt & fallback', () => {
  it('grounds context in computed facts', () => {
    const ctx = buildContext(snap, profile);
    expect(ctx.aqiCategory).toBe('Hazardous');
    expect(ctx.smogTrapRisk).toBe('high');
    expect(ctx.commute.bestSwap).toBe('Metro / train');
  });
  it('builds offline plan with alerts and swaps', () => {
    const p = offlinePlan(snap, profile);
    expect(p.source).toBe('offline');
    expect(p.riskLevel).toBe('severe');
    expect(p.alternatives.length).toBeGreaterThanOrEqual(3);
    expect(p.healthAlerts.length).toBeGreaterThan(0);
  });
});

describe('advise handler', () => {
  const plan = { summary: 's', riskLevel: 'severe', routine: [{ time: '9', activity: 'a', why: 'w' }], indoorHacks: [], alternatives: [], healthAlerts: [] };
  const ok = (text: string) => vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })));

  it('validates input and config', async () => {
    expect((await advise(null, { apiKey: 'k' })).status).toBe(400);
    expect((await advise({ snapshot: {} }, { apiKey: 'k' })).status).toBe(400);
    expect((await advise({ snapshot: snap }, {})).status).toBe(503);
  });
  it('returns parsed plan and sends key in header', async () => {
    const f = ok(JSON.stringify(plan));
    const r = await advise({ snapshot: snap, profile }, { apiKey: 'secret', fetchImpl: f });
    expect(r.status).toBe(200);
    expect(r.body.plan?.summary).toBe('s');
    const [url, init] = f.mock.calls[0];
    expect(url).not.toContain('secret');
    expect(init.headers['x-goog-api-key']).toBe('secret');
  });
  it('answers questions and rejects short ones', async () => {
    expect((await advise({ mode: 'ask', snapshot: snap, question: 'a' }, { apiKey: 'k', fetchImpl: ok('x') })).status).toBe(400);
    const r = await advise({ mode: 'ask', snapshot: snap, question: 'Can kids play outside?' }, { apiKey: 'k', fetchImpl: ok(' No. ') });
    expect(r.body.answer).toBe('No.');
  });
  it('handles upstream failures', async () => {
    const f = vi.fn().mockResolvedValue(new Response('err', { status: 500 }));
    expect((await advise({ snapshot: snap }, { apiKey: 'k', fetchImpl: f })).status).toBe(502);
    expect((await advise({ snapshot: snap }, { apiKey: 'k', fetchImpl: ok('not json') })).status).toBe(502);
  });
});
