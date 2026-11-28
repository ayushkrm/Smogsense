import type { CommuteMode, CookingFuel, Heating, Profile } from './types.js';

// Approximate tailpipe CO2 (g per passenger-km) and exhaust PM2.5 (mg per passenger-km), India/EU averages.
export const COMMUTE_FACTORS: Record<CommuteMode, { label: string; co2: number; pm: number }> = {
  petrol_car: { label: 'Petrol car', co2: 170, pm: 5 },
  diesel_car: { label: 'Diesel car', co2: 165, pm: 30 },
  two_wheeler: { label: 'Two-wheeler', co2: 60, pm: 15 },
  auto_cng: { label: 'CNG auto', co2: 75, pm: 3 },
  bus: { label: 'Bus', co2: 30, pm: 4 },
  metro: { label: 'Metro / train', co2: 15, pm: 0 },
  cycle_walk: { label: 'Cycle / walk', co2: 0, pm: 0 },
  wfh: { label: 'Work from home', co2: 0, pm: 0 },
};

export const COOKING_LABEL: Record<CookingFuel, string> = {
  lpg_png: 'LPG / PNG gas',
  electric: 'Induction / electric',
  biomass_kerosene: 'Wood, coal or kerosene',
};

export const HEATING_LABEL: Record<Heating, string> = {
  none: 'No heating',
  electric: 'Electric heater',
  gas: 'Gas heater',
  wood_coal: 'Wood / coal fire (angithi)',
};

export interface CommuteImpact {
  weeklyKm: number;
  weeklyCo2Kg: number;
  weeklyPmG: number;
  bestSwap: CommuteMode | null;
  swapCo2SavedKgPerMonth: number;
  swapPmSavedGPerMonth: number;
}

const SWAP_ORDER: CommuteMode[] = ['metro', 'bus', 'auto_cng'];

export function commuteImpact(p: Pick<Profile, 'commuteMode' | 'commuteKm' | 'commuteDays'>): CommuteImpact {
  const km = clamp(p.commuteKm, 0, 200);
  const days = clamp(p.commuteDays, 0, 7);
  const weeklyKm = p.commuteMode === 'wfh' ? 0 : km * 2 * days;
  const f = COMMUTE_FACTORS[p.commuteMode];
  const weeklyCo2Kg = round1((weeklyKm * f.co2) / 1000);
  const weeklyPmG = round1((weeklyKm * f.pm) / 1000);

  let bestSwap: CommuteMode | null = null;
  if (weeklyKm > 0) {
    if (km <= 5 && f.co2 > 0) bestSwap = 'cycle_walk';
    else bestSwap = SWAP_ORDER.find((m) => COMMUTE_FACTORS[m].co2 < f.co2) ?? null;
  }
  const s = bestSwap ? COMMUTE_FACTORS[bestSwap] : f;
  const weeksPerMonth = 4.33;
  return {
    weeklyKm,
    weeklyCo2Kg,
    weeklyPmG,
    bestSwap,
    swapCo2SavedKgPerMonth: round1(((weeklyKm * (f.co2 - s.co2)) / 1000) * weeksPerMonth),
    swapPmSavedGPerMonth: round1(((weeklyKm * (f.pm - s.pm)) / 1000) * weeksPerMonth),
  };
}

/** 0-100 household indoor-exposure score (higher = worse) from lifestyle factors. */
export function indoorRiskScore(p: Profile, outdoorAqi: number): number {
  let s = Math.min(50, outdoorAqi / 6); // outdoor infiltration
  if (p.cookingFuel === 'biomass_kerosene') s += 25;
  else if (p.cookingFuel === 'lpg_png') s += 5;
  if (p.heating === 'wood_coal') s += 20;
  else if (p.heating === 'gas') s += 5;
  if (p.hasPurifier) s -= 15;
  return Math.round(clamp(s, 0, 100));
}

export function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
