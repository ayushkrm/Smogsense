import { useEffect, useId, useState } from 'react';
import { reverseGeocode, searchPlaces } from '../lib/openMeteo';
import type { Place } from '../lib/types';

interface Props { onSelect: (p: Place) => void; busy: boolean }

export function LocationBar({ onSelect, busy }: Props) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [msg, setMsg] = useState('');
  const listId = useId();

  const shown = q.trim().length < 2 ? [] : results;

  useEffect(() => {
    if (q.trim().length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      searchPlaces(q, ctl.signal).then(setResults).catch(() => {});
    }, 300);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  const choose = (p: Place) => { setQ(''); setResults([]); onSelect(p); };

  const locate = () => {
    if (!('geolocation' in navigator)) { setMsg('Geolocation not supported. Search your city instead.'); return; }
    setMsg('Locating…');
    navigator.geolocation.getCurrentPosition(
      async (pos) => { setMsg(''); choose(await reverseGeocode(pos.coords.latitude, pos.coords.longitude)); },
      () => setMsg('Location permission denied. Search your city instead.'),
      { timeout: 10_000, maximumAge: 600_000 },
    );
  };

  return (
    <div className="locbar" role="search">
      <div className="combo">
        <label htmlFor="city" className="sr-only">Search city</label>
        <input
          id="city"
          type="search"
          placeholder="Search a city (e.g. Lahore, Delhi, Beijing)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
          aria-controls={listId}
          aria-expanded={shown.length > 0}
          role="combobox"
          maxLength={80}
        />
        {shown.length > 0 && (
          <ul id={listId} className="results" role="listbox" aria-label="Matching places">
            {shown.map((r) => (
              <li key={`${r.lat},${r.lon}`} role="option" aria-selected={false}>
                <button type="button" onClick={() => choose(r)}>
                  {r.name}<span>{[r.admin, r.country].filter(Boolean).join(', ')}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button type="button" className="btn ghost" onClick={locate} disabled={busy}>📍 Use my location</button>
      <p className="hint" aria-live="polite">{msg}</p>
    </div>
  );
}
