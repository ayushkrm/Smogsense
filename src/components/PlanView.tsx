import type { Plan } from '../lib/types';

export function PlanView({ plan }: { plan: Plan }) {
  return (
    <section className="card plan" aria-labelledby="plan-h">
      <h2 id="plan-h">Today’s clean-air plan <span className={`risk risk-${plan.riskLevel}`}>{plan.riskLevel} risk</span></h2>
      <p className="summary">{plan.summary}</p>
      {plan.source === 'offline' && <p className="muted">Showing offline rule-based plan (GenAI unavailable).</p>}

      {plan.healthAlerts.length > 0 && (
        <div className="alerts" role="note" aria-label="Health alerts">
          {plan.healthAlerts.map((a, i) => <p key={i}><b aria-hidden="true">!</b> {a}</p>)}
        </div>
      )}

      <h3>Low-emission routine</h3>
      <ol className="timeline">
        {plan.routine.map((r, i) => (
          <li key={i}>
            <time>{r.time}</time>
            <div><strong>{r.activity}</strong><p>{r.why}</p></div>
          </li>
        ))}
      </ol>

      <h3>Indoor air hacks</h3>
      <ul className="tiles">
        {plan.indoorHacks.map((h, i) => (
          <li key={i}><strong>{h.title}</strong><p>{h.detail}</p><p className="impact">Impact: {h.impact}</p></li>
        ))}
      </ul>

      <h3>Sustainable swaps</h3>
      <ul className="tiles">
        {plan.alternatives.map((a, i) => (
          <li key={i}>
            <p><s>{a.current}</s> → <strong>{a.swap}</strong></p>
            <p className="impact">Impact: {a.impact}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
