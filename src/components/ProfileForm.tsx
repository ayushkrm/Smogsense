import { COMMUTE_FACTORS, COOKING_LABEL, HEATING_LABEL } from '../lib/impact';
import type { CommuteMode, CookingFuel, Heating, Profile } from '../lib/types';

interface Props { profile: Profile; onChange: (p: Profile) => void }

export function ProfileForm({ profile: p, onChange }: Props) {
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => onChange({ ...p, [k]: v });

  return (
    <section className="card" aria-labelledby="prof-h">
      <h2 id="prof-h">Your household & lifestyle</h2>
      <form className="form" onSubmit={(e) => e.preventDefault()}>
        <label>
          People at home
          <input type="number" min={1} max={20} value={p.householdSize} onChange={(e) => set('householdSize', Number(e.target.value))} />
        </label>

        <fieldset>
          <legend>Who needs extra care?</legend>
          <label className="check"><input type="checkbox" checked={p.hasChildren} onChange={(e) => set('hasChildren', e.target.checked)} /> Children</label>
          <label className="check"><input type="checkbox" checked={p.hasElderly} onChange={(e) => set('hasElderly', e.target.checked)} /> Elderly (65+)</label>
          <label className="check"><input type="checkbox" checked={p.hasSensitive} onChange={(e) => set('hasSensitive', e.target.checked)} /> Asthma / heart / lung condition</label>
        </fieldset>

        <label>
          Daily commute
          <select value={p.commuteMode} onChange={(e) => set('commuteMode', e.target.value as CommuteMode)}>
            {Object.entries(COMMUTE_FACTORS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>

        {p.commuteMode !== 'wfh' && (
          <div className="row">
            <label>
              One-way km
              <input type="number" min={0} max={200} step={0.5} value={p.commuteKm} onChange={(e) => set('commuteKm', Number(e.target.value))} />
            </label>
            <label>
              Days / week
              <input type="number" min={0} max={7} value={p.commuteDays} onChange={(e) => set('commuteDays', Number(e.target.value))} />
            </label>
          </div>
        )}

        <label>
          Cooking fuel
          <select value={p.cookingFuel} onChange={(e) => set('cookingFuel', e.target.value as CookingFuel)}>
            {Object.entries(COOKING_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>

        <label>
          Winter heating
          <select value={p.heating} onChange={(e) => set('heating', e.target.value as Heating)}>
            {Object.entries(HEATING_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>

        <label>
          Outdoor exercise
          <select value={p.exercise} onChange={(e) => set('exercise', e.target.value as Profile['exercise'])}>
            <option value="morning">Morning</option>
            <option value="evening">Evening</option>
            <option value="none">None</option>
          </select>
        </label>

        <label className="check"><input type="checkbox" checked={p.hasPurifier} onChange={(e) => set('hasPurifier', e.target.checked)} /> We have an air purifier</label>
      </form>
    </section>
  );
}
