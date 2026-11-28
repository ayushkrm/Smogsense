import { clamp } from './impact.js';
import type { AirSnapshot, CommuteMode, CookingFuel, Heating, HourPoint, Plan, Profile } from './types.js';

const MODES: CommuteMode[] = ['petrol_car', 'diesel_car', 'two_wheeler', 'auto_cng', 'bus', 'metro', 'cycle_walk', 'wfh'];
const FUELS: CookingFuel[] = ['lpg_png', 'electric', 'biomass_kerosene'];
const HEAT: Heating[] = ['none', 'electric', 'gas', 'wood_coal'];
const EXERCISE = ['morning', 'evening', 'none'] as const;
const LEVELS = ['low', 'moderate', 'high', 'severe'] as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, min: number, max: number) => clamp(Number(v), min, max);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\p{Cc}/gu, ' ').trim().slice(0, max) : '');
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const bool = (v: unknown) => v === true;

export function sanitizeProfile(v: unknown): Profile {
  const o = isObj(v) ? v : {};
  return {
    householdSize: Math.round(num(o.householdSize, 1, 20)),
    hasChildren: bool(o.hasChildren),
    hasElderly: bool(o.hasElderly),
    hasSensitive: bool(o.hasSensitive),
    commuteMode: pick(o.commuteMode, MODES, 'bus'),
    commuteKm: num(o.commuteKm, 0, 200),
    commuteDays: Math.round(num(o.commuteDays, 0, 7)),
    cookingFuel: pick(o.cookingFuel, FUELS, 'lpg_png'),
    heating: pick(o.heating, HEAT, 'none'),
    hasPurifier: bool(o.hasPurifier),
    exercise: pick(o.exercise, EXERCISE, 'none'),
  };
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function sanitizeSnapshot(v: unknown): AirSnapshot | null {
  if (!isObj(v) || !isObj(v.place) || !isObj(v.current) || !isObj(v.weather) || !Array.isArray(v.hourly)) return null;
  const p = v.place, c = v.current, w = v.weather;
  const lat = Number(p.lat), lon = Number(p.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const hourly: HourPoint[] = v.hourly.slice(0, 48).flatMap((h) => {
    if (!isObj(h) || typeof h.time !== 'string' || !ISO.test(h.time)) return [];
    const aqi = h.aqi == null ? null : num(h.aqi, 0, 1000);
    const pm25 = h.pm25 == null ? null : num(h.pm25, 0, 2000);
    return [{ time: h.time, aqi, pm25 }];
  });
  return {
    place: { name: str(p.name, 80) || 'Unknown', lat, lon, admin: str(p.admin, 80) || undefined, country: str(p.country, 60) || undefined },
    fetchedAt: typeof v.fetchedAt === 'string' && ISO.test(v.fetchedAt) ? v.fetchedAt : '',
    current: {
      aqi: Math.round(num(c.aqi, 0, 1000)),
      pm25: num(c.pm25, 0, 2000),
      pm10: num(c.pm10, 0, 3000),
      no2: num(c.no2, 0, 2000),
      o3: num(c.o3, 0, 2000),
      so2: num(c.so2, 0, 2000),
      co: num(c.co, 0, 50000),
    },
    weather: { tempC: num(w.tempC, -60, 60), humidity: num(w.humidity, 0, 100), windKmh: num(w.windKmh, 0, 300) },
    hourly,
  };
}

const arr = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);

/** Defensive parse of the model's JSON so a malformed reply can't break the UI. */
export function parsePlan(raw: unknown): Plan | null {
  if (!isObj(raw)) return null;
  const routine = arr(raw.routine, 12).filter(isObj).map((r) => ({ time: str(r.time, 40), activity: str(r.activity, 200), why: str(r.why, 300) }));
  const indoorHacks = arr(raw.indoorHacks, 8).filter(isObj).map((r) => ({ title: str(r.title, 100), detail: str(r.detail, 400), impact: str(r.impact, 300) }));
  const alternatives = arr(raw.alternatives, 8).filter(isObj).map((r) => ({ current: str(r.current, 120), swap: str(r.swap, 200), impact: str(r.impact, 300) }));
  const summary = str(raw.summary, 600);
  if (!summary || routine.length === 0) return null;
  return {
    summary,
    riskLevel: pick(raw.riskLevel, LEVELS, 'moderate'),
    routine,
    indoorHacks,
    alternatives,
    healthAlerts: arr(raw.healthAlerts, 6).map((s) => str(s, 300)).filter(Boolean),
    source: 'gemini',
  };
}
