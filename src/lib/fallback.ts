import { aqiBand, bestWindow, formatHour, smogTrapRisk, worstHour } from './aqi.js';
import { COMMUTE_FACTORS, commuteImpact } from './impact.js';
import type { AirSnapshot, Plan, Profile } from './types.js';

/** Rule-based plan used when the GenAI service is unavailable, so the app never dead-ends. */
export function offlinePlan(snap: AirSnapshot, p: Profile): Plan {
  const band = aqiBand(snap.current.aqi);
  const win = bestWindow(snap.hourly);
  const worst = worstHour(snap.hourly);
  const c = commuteImpact(p);
  const winText = win ? `${formatHour(win.start)}–${formatHour(win.end)}` : 'midday';
  const bad = snap.current.aqi > 150;

  const routine = [
    { time: 'Morning', activity: bad ? 'Keep windows closed; skip outdoor walks' : 'Short walk if AQI stays below 100', why: 'Early-morning smog is usually densest in winter.' },
    { time: winText, activity: 'Ventilate rooms for 10–15 minutes and do outdoor errands', why: `Cleanest forecast window (avg AQI ${win?.avgAqi ?? 'n/a'}).` },
    { time: 'Commute', activity: c.bestSwap ? `Try ${COMMUTE_FACTORS[c.bestSwap].label.toLowerCase()} instead of ${COMMUTE_FACTORS[p.commuteMode].label.toLowerCase()}` : 'Keep your low-emission commute', why: 'Cuts both your exposure in traffic and local emissions.' },
    { time: worst ? formatHour(worst.time) : 'Evening', activity: 'Stay indoors, run purifier on high', why: `Worst forecast hour (AQI ${worst?.aqi ?? 'n/a'}).` },
    { time: 'Night', activity: 'Close windows, run purifier in bedrooms', why: 'Calm, cold nights trap smog near the ground.' },
  ];

  const indoorHacks = [
    { title: 'Seal gaps', detail: 'Use door draft stoppers and wet towels at window gaps on high-AQI days.', impact: 'Reduces outdoor PM2.5 infiltration noticeably.' },
    { title: 'DIY box-fan filter', detail: 'Tape a MERV-13 filter to a box fan if you have no purifier.', impact: 'Low-cost way to cut indoor PM2.5 in one room.' },
    { title: 'Ventilate while cooking', detail: 'Use the exhaust fan or chimney and lids on pots.', impact: 'Cooking is a major indoor particle source.' },
    { title: 'No incense or mosquito coils', detail: 'Avoid agarbatti, coils and candles on smoggy days.', impact: 'Each releases fine particles indoors.' },
    { title: 'Wet-mop, don’t sweep', detail: 'Dry sweeping resuspends settled dust.', impact: 'Keeps PM10 down indoors.' },
  ];

  const alternatives = [];
  if (c.bestSwap) alternatives.push({ current: COMMUTE_FACTORS[p.commuteMode].label, swap: COMMUTE_FACTORS[c.bestSwap].label, impact: `Saves ~${c.swapCo2SavedKgPerMonth} kg CO2 and ~${c.swapPmSavedGPerMonth} g exhaust PM2.5 per month.` });
  if (p.cookingFuel === 'biomass_kerosene') alternatives.push({ current: 'Wood/coal/kerosene stove', swap: 'LPG or induction', impact: 'Removes the largest indoor smoke source for the family.' });
  if (p.heating === 'wood_coal') alternatives.push({ current: 'Wood/coal fire for warmth', swap: 'Electric heater or layered clothing', impact: 'Avoids indoor smoke and carbon monoxide risk.' });
  alternatives.push({ current: 'Burning leaves or waste', swap: 'Compost or municipal pickup', impact: 'Open burning is a key winter smog source locally.' });

  const healthAlerts: string[] = [];
  if (bad && (p.hasChildren || p.hasElderly || p.hasSensitive)) healthAlerts.push('Vulnerable members should stay indoors and wear an N95 if going out.');
  if (p.hasSensitive) healthAlerts.push('Keep inhalers/medication handy; see a doctor for breathlessness or chest pain.');
  if (smogTrapRisk(snap.weather) === 'high') healthAlerts.push('Cold, still air is trapping smog — expect pollution to build overnight.');

  return { summary: `AQI ${snap.current.aqi} (${band.label}). ${band.advice}`, riskLevel: band.level, routine, indoorHacks, alternatives, healthAlerts, source: 'offline' };
}
