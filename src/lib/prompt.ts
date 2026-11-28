import { aqiBand, bestWindow, cigarettesEquivalent, smogTrapRisk, worstHour } from './aqi.js';
import { COMMUTE_FACTORS, COOKING_LABEL, HEATING_LABEL, commuteImpact, indoorRiskScore } from './impact.js';
import type { AirSnapshot, Profile } from './types.js';

/** Facts computed deterministically so the model explains real numbers instead of inventing them. */
export function buildContext(snap: AirSnapshot, p: Profile) {
  const band = aqiBand(snap.current.aqi);
  const win = bestWindow(snap.hourly);
  const worst = worstHour(snap.hourly);
  const commute = commuteImpact(p);
  return {
    location: [snap.place.name, snap.place.admin, snap.place.country].filter(Boolean).join(', '),
    observedAt: snap.fetchedAt,
    aqi: snap.current.aqi,
    aqiCategory: band.label,
    pollutants: snap.current,
    cigarettesPerDayEquivalent: cigarettesEquivalent(snap.current.pm25),
    weather: snap.weather,
    smogTrapRisk: smogTrapRisk(snap.weather),
    cleanestWindowToday: win,
    worstHour: worst,
    household: {
      size: p.householdSize,
      children: p.hasChildren,
      elderly: p.hasElderly,
      respiratoryOrHeartCondition: p.hasSensitive,
      airPurifier: p.hasPurifier,
      exerciseHabit: p.exercise,
      cooking: COOKING_LABEL[p.cookingFuel],
      heating: HEATING_LABEL[p.heating],
      indoorRiskScore0to100: indoorRiskScore(p, snap.current.aqi),
    },
    commute: {
      mode: COMMUTE_FACTORS[p.commuteMode].label,
      oneWayKm: p.commuteKm,
      daysPerWeek: p.commuteDays,
      ...commute,
      bestSwap: commute.bestSwap ? COMMUTE_FACTORS[commute.bestSwap].label : null,
    },
  };
}

export const SYSTEM_PROMPT = `You are SmogSense, an urban air-quality assistant for families and communities during winter smog.
Use ONLY the live data and computed numbers in the CONTEXT JSON. Never invent AQI values or times.
Goals:
1. A realistic low-emission daily routine for today (6-9 items) timed around the cleanest and worst air windows.
2. 4-6 practical, low-cost indoor air quality hacks suited to this household (cooking fuel, heating, purifier, vulnerable members).
3. 3-5 sustainable alternatives to their current habits (commute, cooking, heating, waste burning, etc.) tailored to the location.
4. For every hack and alternative, explain the direct impact clearly: on the family's exposure AND on emissions, quoting the provided numbers (kg CO2, grams PM2.5, AQI) when relevant.
5. Health alerts specific to children, elderly or people with respiratory/heart conditions when present. Not medical diagnosis; advise a doctor for symptoms.
Be concise, concrete and culturally relevant to the location. Plain language, no markdown.`;

export function buildPlanPrompt(ctx: ReturnType<typeof buildContext>): string {
  return `CONTEXT:\n${JSON.stringify(ctx)}\n\nCreate today's air-quality plan.`;
}

export function buildAskPrompt(ctx: ReturnType<typeof buildContext>, question: string): string {
  return `CONTEXT:\n${JSON.stringify(ctx)}\n\nUser question: ${question}\nAnswer in under 120 words, grounded in the context. Plain text only.`;
}

export const PLAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    riskLevel: { type: 'STRING', enum: ['low', 'moderate', 'high', 'severe'] },
    routine: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { time: { type: 'STRING' }, activity: { type: 'STRING' }, why: { type: 'STRING' } }, required: ['time', 'activity', 'why'] },
    },
    indoorHacks: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { title: { type: 'STRING' }, detail: { type: 'STRING' }, impact: { type: 'STRING' } }, required: ['title', 'detail', 'impact'] },
    },
    alternatives: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { current: { type: 'STRING' }, swap: { type: 'STRING' }, impact: { type: 'STRING' } }, required: ['current', 'swap', 'impact'] },
    },
    healthAlerts: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['summary', 'riskLevel', 'routine', 'indoorHacks', 'alternatives', 'healthAlerts'],
} as const;
