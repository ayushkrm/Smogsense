import { aqiBand, bestWindow, cigarettesEquivalent, formatHour, smogTrapRisk, worstHour } from '../lib/aqi';
import type { AirSnapshot } from '../lib/types';

export function AirPanel({ snap }: { snap: AirSnapshot }) {
  const { current: c, weather: w } = snap;
  const band = aqiBand(c.aqi);
  const win = bestWindow(snap.hourly);
  const worst = worstHour(snap.hourly);
  const trap = smogTrapRisk(w);
  const place = [snap.place.name, snap.place.admin, snap.place.country].filter(Boolean).join(', ');

  return (
    <section className="card air" aria-labelledby="air-h">
      <h2 id="air-h">Live air in {place}</h2>
      <div className="aqi-row">
        <div className="aqi" style={{ background: band.color }} aria-label={`US AQI ${c.aqi}, ${band.label}`}>
          <span className="aqi-num">{c.aqi}</span>
          <span className="aqi-lbl">US AQI</span>
        </div>
        <div>
          <p className="band">{band.label}</p>
          <p>{band.advice}</p>
          <p className="muted">
            Breathing this for 24h ≈ <strong>{cigarettesEquivalent(c.pm25)} cigarettes</strong>. Updated {snap.fetchedAt ? formatHour(snap.fetchedAt) : 'now'}.
          </p>
        </div>
      </div>

      <dl className="grid">
        <Stat k="PM2.5" v={c.pm25} u="µg/m³" />
        <Stat k="PM10" v={c.pm10} u="µg/m³" />
        <Stat k="NO₂" v={c.no2} u="µg/m³" />
        <Stat k="O₃" v={c.o3} u="µg/m³" />
        <Stat k="SO₂" v={c.so2} u="µg/m³" />
        <Stat k="CO" v={c.co} u="µg/m³" />
        <Stat k="Temp" v={w.tempC} u="°C" />
        <Stat k="Wind" v={w.windKmh} u="km/h" />
      </dl>

      <ul className="chips">
        <li className={`chip trap-${trap}`}>Smog-trap risk: <strong>{trap}</strong> {trap !== 'low' && '(cold, calm air)'}</li>
        {win && <li className="chip good">Cleanest window: <strong>{formatHour(win.start)}–{formatHour(win.end)}</strong> (AQI ~{win.avgAqi})</li>}
        {worst && <li className="chip bad">Worst hour: <strong>{formatHour(worst.time)}</strong> (AQI {worst.aqi})</li>}
      </ul>

      <Forecast snap={snap} />
    </section>
  );
}

function Stat({ k, v, u }: { k: string; v: number; u: string }) {
  return (
    <div className="stat">
      <dt>{k}</dt>
      <dd>{Math.round(v * 10) / 10} <small>{u}</small></dd>
    </div>
  );
}

function Forecast({ snap }: { snap: AirSnapshot }) {
  const pts = snap.hourly.filter((p) => p.aqi != null);
  if (pts.length === 0) return null;
  const max = Math.max(150, ...pts.map((p) => p.aqi as number));
  return (
    <figure className="forecast">
      <figcaption>Next 24 hours (US AQI)</figcaption>
      <div className="bars" aria-hidden="true">
        {pts.map((p) => (
          <div key={p.time} className="bar" title={`${formatHour(p.time)}: AQI ${p.aqi}`}>
            <span style={{ height: `${((p.aqi as number) / max) * 100}%`, background: aqiBand(p.aqi as number).color }} />
            <em>{new Date(p.time).getHours() % 3 === 0 ? formatHour(p.time) : ''}</em>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>Hourly AQI forecast</caption>
        <thead><tr><th>Time</th><th>AQI</th></tr></thead>
        <tbody>{pts.map((p) => <tr key={p.time}><td>{formatHour(p.time)}</td><td>{p.aqi}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
