import type { HourPoint, Weather } from './types.js';

export interface AqiBand {
  max: number;
  label: string;
  level: 'low' | 'moderate' | 'high' | 'severe';
  color: string;
  advice: string;
}

// US EPA AQI bands
export const AQI_BANDS: AqiBand[] = [
  { max: 50, label: 'Good', level: 'low', color: '#9BE59B', advice: 'Air is clean. Ventilate and go outside freely.' },
  { max: 100, label: 'Moderate', level: 'moderate', color: '#FFE066', advice: 'Acceptable. Unusually sensitive people should limit long exertion.' },
  { max: 150, label: 'Unhealthy for sensitive groups', level: 'high', color: '#FFC15E', advice: 'Children, elderly and people with lung/heart issues should reduce outdoor exertion.' },
  { max: 200, label: 'Unhealthy', level: 'high', color: '#FF8A80', advice: 'Everyone should cut outdoor exertion. Wear an N95 outside.' },
  { max: 300, label: 'Very unhealthy', level: 'severe', color: '#FF5C5C', advice: 'Stay indoors with windows shut and a purifier running.' },
  { max: Infinity, label: 'Hazardous', level: 'severe', color: '#E03131', advice: 'Health emergency conditions. Avoid all outdoor activity.' },
];

export function aqiBand(aqi: number): AqiBand {
  const v = Number.isFinite(aqi) ? Math.max(0, aqi) : 0;
  return AQI_BANDS.find((b) => v <= b.max) ?? AQI_BANDS[AQI_BANDS.length - 1];
}

/** Rough cigarette-equivalent of 24h PM2.5 exposure (Berkeley Earth: 22 µg/m³ ≈ 1 cigarette/day). */
export function cigarettesEquivalent(pm25: number): number {
  if (!Number.isFinite(pm25) || pm25 <= 0) return 0;
  return Math.round((pm25 / 22) * 10) / 10;
}

export interface Window { start: string; end: string; avgAqi: number }

/**
 * Cleanest contiguous window of `hours` length within daytime (fromHour..toHour local).
 * Returns null when not enough data.
 */
export function bestWindow(points: HourPoint[], hours = 2, fromHour = 6, toHour = 21): Window | null {
  let best: Window | null = null;
  for (let i = 0; i + hours <= points.length; i++) {
    const slice = points.slice(i, i + hours);
    if (slice.some((p) => p.aqi == null)) continue;
    const startH = new Date(slice[0].time).getHours();
    const endH = startH + hours;
    if (startH < fromHour || endH > toHour) continue;
    const avg = slice.reduce((s, p) => s + (p.aqi as number), 0) / hours;
    if (!best || avg < best.avgAqi) {
      const last = new Date(slice[hours - 1].time);
      last.setHours(last.getHours() + 1);
      best = { start: slice[0].time, end: toLocalIso(last), avgAqi: Math.round(avg) };
    }
  }
  return best;
}

export function worstHour(points: HourPoint[]): HourPoint | null {
  return points.reduce<HourPoint | null>((w, p) => (p.aqi != null && (!w || (w.aqi ?? -1) < p.aqi) ? p : w), null);
}

/** Cold + calm air traps pollutants near ground (temperature inversion proxy). */
export function smogTrapRisk(w: Weather): 'low' | 'medium' | 'high' {
  if (w.windKmh < 6 && w.tempC < 15) return 'high';
  if (w.windKmh < 10 && w.tempC < 20) return 'medium';
  return 'low';
}

function toLocalIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function formatHour(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: 'numeric', hour12: true });
}
