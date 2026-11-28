import { COMMUTE_FACTORS, commuteImpact, indoorRiskScore } from '../lib/impact';
import type { Profile } from '../lib/types';

export function ImpactCard({ profile, aqi }: { profile: Profile; aqi: number }) {
  const c = commuteImpact(profile);
  const indoor = indoorRiskScore(profile, aqi);
  return (
    <section className="card" aria-labelledby="imp-h">
      <h2 id="imp-h">Your footprint & exposure</h2>
      <dl className="grid">
        <div className="stat"><dt>Commute CO₂ / week</dt><dd>{c.weeklyCo2Kg} <small>kg</small></dd></div>
        <div className="stat"><dt>Exhaust PM2.5 / week</dt><dd>{c.weeklyPmG} <small>g</small></dd></div>
        <div className="stat"><dt>Indoor risk score</dt><dd>{indoor}<small>/100</small></dd></div>
      </dl>
      <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={indoor} aria-label="Indoor exposure risk">
        <span style={{ width: `${indoor}%` }} />
      </div>
      {c.bestSwap && (
        <p className="impact">
          Switching to <strong>{COMMUTE_FACTORS[c.bestSwap].label.toLowerCase()}</strong> saves ~<strong>{c.swapCo2SavedKgPerMonth} kg CO₂</strong> and ~<strong>{c.swapPmSavedGPerMonth} g PM2.5</strong> a month.
        </p>
      )}
    </section>
  );
}
