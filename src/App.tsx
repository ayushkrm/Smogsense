import { useCallback, useEffect, useState } from 'react';
import { AirPanel } from './components/AirPanel';
import { ImpactCard } from './components/ImpactCard';
import { LocationBar } from './components/LocationBar';
import { PlanView } from './components/PlanView';
import { ProfileForm } from './components/ProfileForm';
import { askQuestion, requestPlan } from './lib/api';
import { offlinePlan } from './lib/fallback';
import { fetchAirSnapshot } from './lib/openMeteo';
import { sanitizeProfile } from './lib/validate';
import type { AirSnapshot, Place, Plan, Profile } from './lib/types';

const DEFAULT_PLACE: Place = { name: 'New Delhi', lat: 28.6139, lon: 77.209, admin: 'Delhi', country: 'India' };
const DEFAULT_PROFILE: Profile = {
  householdSize: 4, hasChildren: true, hasElderly: false, hasSensitive: false,
  commuteMode: 'petrol_car', commuteKm: 12, commuteDays: 5,
  cookingFuel: 'lpg_png', heating: 'electric', hasPurifier: false, exercise: 'morning',
};
const KEY = 'smogsense.profile';

function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitizeProfile(JSON.parse(raw)) : DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export default function App() {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [snap, setSnap] = useState<AirSnapshot | null>(null);
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loadingAir, setLoadingAir] = useState(true);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [error, setError] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* storage unavailable */ }
  }, [profile]);

  const selectPlace = (p: Place) => {
    setLoadingAir(true);
    setError('');
    setPlan(null);
    setAnswer('');
    setPlace(p);
  };

  useEffect(() => {
    const ctl = new AbortController();
    fetchAirSnapshot(place, ctl.signal)
      .then(setSnap)
      .catch((e: unknown) => { if (!ctl.signal.aborted) setError(`Couldn't load live air data. ${(e as Error).message}`); })
      .finally(() => { if (!ctl.signal.aborted) setLoadingAir(false); });
    return () => ctl.abort();
  }, [place]);

  const generate = useCallback(async () => {
    if (!snap) return;
    setLoadingPlan(true);
    setError('');
    try {
      setPlan(await requestPlan(snap, profile));
    } catch {
      setPlan(offlinePlan(snap, profile));
    } finally {
      setLoadingPlan(false);
    }
  }, [snap, profile]);

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snap || question.trim().length < 3) return;
    setAsking(true);
    setAnswer('');
    try {
      setAnswer(await askQuestion(snap, profile, question));
    } catch (err) {
      setAnswer(`Sorry, couldn't answer right now (${(err as Error).message}).`);
    } finally {
      setAsking(false);
    }
  };

  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="hero">
        <div className="wrap">
          <p className="brand"><img src="/logo.svg" alt="" width="44" height="44" /> SmogSense</p>
          <h1>Breathe smarter through <mark>smog season</mark></h1>
          <p className="tag">Live air quality + Gemini-powered routines, indoor hacks and greener swaps for your family.</p>
          <LocationBar onSelect={selectPlace} busy={loadingAir} />
        </div>
      </header>

      <main id="main" className="wrap layout">
        <div aria-live="polite" className="status">
          {loadingAir && <p className="loading">Fetching live air data…</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>

        {snap && <AirPanel snap={snap} />}

        <div className="cols">
          <ProfileForm profile={profile} onChange={(p) => { setProfile(p); setPlan(null); }} />
          {snap && <ImpactCard profile={profile} aqi={snap.current.aqi} />}
        </div>

        {snap && (
          <div className="cta">
            <button type="button" className="btn primary" onClick={generate} disabled={loadingPlan} aria-busy={loadingPlan}>
              {loadingPlan ? 'Building your plan…' : 'Generate today’s clean-air plan →'}
            </button>
          </div>
        )}

        <div aria-live="polite">{plan && <PlanView plan={plan} />}</div>

        {snap && (
          <section className="card" aria-labelledby="ask-h">
            <h2 id="ask-h">Ask SmogSense</h2>
            <form className="ask" onSubmit={ask}>
              <label htmlFor="q" className="sr-only">Your question</label>
              <input
                id="q"
                value={question}
                maxLength={300}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Is it safe to take my kids to the park at 4pm?"
              />
              <button className="btn primary" disabled={asking || question.trim().length < 3}>{asking ? 'Thinking…' : 'Ask'}</button>
            </form>
            <p className="answer" aria-live="polite">{answer}</p>
          </section>
        )}
      </main>

      <footer className="wrap foot">
        <p>Data: Open-Meteo Air Quality (CAMS) · AI: Google Gemini · Not medical advice.</p>
      </footer>
    </>
  );
}
