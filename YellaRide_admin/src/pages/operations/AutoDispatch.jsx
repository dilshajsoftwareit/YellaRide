import './AutoDispatch.css';
// src/pages/operations/AutoDispatch.jsx
import { useEffect, useRef, useState } from 'react';
import { dispatchQueue, nearbyDrivers } from '../../data/opsModules';
import { MATCH_LOG } from '../../data/opsModules';

const makeQueue = () =>
  dispatchQueue.map((q) => ({ ...q, attempt: 0, offeredTo: null, secondsLeft: 0, state: 'waiting' }));

export default function AutoDispatch() {
  const [enabled, setEnabled] = useState(true);
  const [settings, setSettings] = useState({ responseSeconds: 20, maxAttempts: 3, radiusKm: 3 });
  const [queue, setQueue] = useState(makeQueue);
  const [log, setLog] = useState([]);
  const [overrides, setOverrides] = useState({});
  const driverIdx = useRef(0);

  const addLog = (text) =>
    setLog((l) => [{ id: Date.now() + Math.random(), time: new Date().toLocaleTimeString(), text }, ...l].slice(0, 12));

  const nextDriver = () => nearbyDrivers[driverIdx.current++ % nearbyDrivers.length];

  // One tick per second: offer rides, count down, accept/decline (simulated)
  useEffect(() => {
    if (!enabled) return undefined;
    const t = setInterval(() => {
      setQueue((prev) =>
        prev.map((q) => {
          if (q.state === 'assigned' || q.state === 'manual') return q;

          if (q.state === 'waiting') {
            const driver = nextDriver();
            addLog(`${q.id} offered to ${driver} (attempt ${q.attempt + 1})`);
            return { ...q, state: 'offered', offeredTo: driver, attempt: q.attempt + 1, secondsLeft: settings.responseSeconds };
          }

          // state === 'offered'
          const left = q.secondsLeft - 1;
          const accepted = Math.random() < 0.06; // simulated driver accepting
          if (accepted) {
            addLog(`${q.offeredTo} accepted ${q.id}`);
            return { ...q, state: 'assigned', secondsLeft: 0 };
          }
          if (left <= 0) {
            if (q.attempt >= settings.maxAttempts) {
              addLog(`${q.id} needs manual dispatch: no driver accepted after ${q.attempt} tries`);
              return { ...q, state: 'manual', offeredTo: null, secondsLeft: 0 };
            }
            addLog(`${q.offeredTo} did not respond to ${q.id}`);
            return { ...q, state: 'waiting', offeredTo: null, secondsLeft: 0 };
          }
          return { ...q, secondsLeft: left };
        })
      );
    }, 1000);
    return () => clearInterval(t);
  }, [enabled, settings.responseSeconds, settings.maxAttempts]);

  const update = (key) => (e) =>
    setSettings((s) => ({ ...s, [key]: Math.max(1, Number(e.target.value) || 1) }));

  const reset = () => { setQueue(makeQueue()); setLog([]); };
  const assignManually = (id) => {
    setQueue((p) => p.map((q) => (q.id === id ? { ...q, state: 'assigned' } : q)));
    addLog(`${id} assigned manually by operator`);
  };

  const count = (s) => queue.filter((q) => q.state === s).length;
  const accepted = MATCH_LOG.filter((m) => m.outcome === 'Accepted');
  const autoRate = accepted.length ? Math.round((accepted.filter((m) => m.mode === 'Auto').length / accepted.length) * 100) : 0;
  const scored = MATCH_LOG.filter((m) => m.mode === 'Auto');
  const avgScore = scored.length ? Math.round(scored.reduce((t, m) => t + m.score, 0) / scored.length) : 0;
  const badge = {
    waiting:  ['info', 'Finding driver'],
    offered:  ['warn', 'Offer sent'],
    assigned: ['good', 'Assigned'],
    manual:   ['bad', 'Needs manual dispatch'],
  };

  return (
    <div className="ox-page">
      <div className="welcome-row">
        <div>
          <h2>AI Driver Matching Monitor</h2>
          <p>See how drivers are chosen, which offers fail, and step in when needed.</p>
        </div>
      </div>
      <div className="ox-card">
        <div className="ox-toolbar">
          <label className="ox-switch">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Auto-dispatch is {enabled ? 'on' : 'off'}
          </label>
          <button className="ox-btn" onClick={reset}>Reset demo queue</button>
        </div>
        <div className="ox-settings" style={{ marginTop: 14 }}>
          <div className="ox-field">
            <label htmlFor="ox-resp">Driver response time (seconds)</label>
            <input id="ox-resp" className="ox-input" type="number" min="5" value={settings.responseSeconds} onChange={update('responseSeconds')} />
          </div>
          <div className="ox-field">
            <label htmlFor="ox-att">Drivers to try per ride</label>
            <input id="ox-att" className="ox-input" type="number" min="1" value={settings.maxAttempts} onChange={update('maxAttempts')} />
          </div>
          <div className="ox-field">
            <label htmlFor="ox-rad">Search radius (km)</label>
            <input id="ox-rad" className="ox-input" type="number" min="1" value={settings.radiusKm} onChange={update('radiusKm')} />
          </div>
        </div>
      </div>

      <div className="ox-stats">
        <div className="ox-stat"><strong>{count('waiting') + count('offered')}</strong><span>Being dispatched</span></div>
        <div className="ox-stat good"><strong>{count('assigned')}</strong><span>Assigned</span></div>
        <div className="ox-stat bad"><strong>{count('manual')}</strong><span>Need an operator</span></div>
      </div>

      <div className="ox-card ox-table-wrap">
        <table className="ox-table">
          <thead>
            <tr><th>Request</th><th>Passenger</th><th>Pickup</th><th>Vehicle</th><th>Offered to</th><th>Attempt</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {queue.map((q) => {
              const [tone, text] = badge[q.state];
              return (
                <tr key={q.id}>
                  <td><strong>{q.id}</strong></td>
                  <td>{q.passenger}</td>
                  <td>{q.pickup}</td>
                  <td>{q.vehicle}</td>
                  <td>{q.offeredTo ? `${q.offeredTo} (${q.secondsLeft}s)` : '-'}</td>
                  <td>{q.attempt} of {settings.maxAttempts}</td>
                  <td><span className={`ox-badge ${tone}`}>{text}</span></td>
                  <td>
                    {q.state === 'manual' && (
                      <button className="ox-btn primary" onClick={() => assignManually(q.id)}>Assign manually</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="ox-card">
        <strong>Dispatch log</strong>
        {log.length === 0 ? (
          <div className="ox-empty">No activity yet. Turn auto-dispatch on to start.</div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
            {log.map((l) => (
              <li key={l.id} className="ox-note" style={{ padding: '4px 0' }}>{l.time}: {l.text}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="ox-stats">
        <div className="ox-stat good"><strong>{autoRate}%</strong><span>Auto-assignment rate</span></div>
        <div className="ox-stat"><strong>{MATCH_LOG.filter((m) => m.mode === 'Manual').length}</strong><span>Manual assignments</span></div>
        <div className="ox-stat warn"><strong>{MATCH_LOG.filter((m) => m.outcome !== 'Accepted').length}</strong><span>Rejected or timed-out offers</span></div>
        <div className="ox-stat"><strong>{avgScore}</strong><span>Average match score</span></div>
      </div>

      <div className="ox-card ox-table-wrap">
        <strong>Matching decisions</strong>
        <table className="ox-table">
          <thead>
            <tr><th>Ride</th><th>Passenger</th><th>Driver offered</th><th>Score</th><th>Distance</th><th>Rating</th><th>Acceptance</th><th>Why chosen</th><th>Outcome</th><th>Mode</th><th /></tr>
          </thead>
          <tbody>
            {MATCH_LOG.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.ride}</strong></td><td>{m.passenger}</td><td>{m.driver}</td>
                <td>{m.mode === 'Manual' ? '—' : m.score}</td><td>{m.mode === 'Manual' ? '—' : `${m.distanceKm} km`}</td><td>{m.rating}</td><td>{m.mode === 'Manual' ? '—' : `${m.acceptance}%`}</td>
                <td style={{ whiteSpace: 'normal', minWidth: 220 }}>{m.reason}</td>
                <td><span className={`ox-badge ${m.outcome === 'Accepted' ? 'good' : 'bad'}`}>{m.outcome}</span></td>
                <td>{m.mode}</td>
                <td>
                  {m.outcome !== 'Accepted' && !overrides[m.id] && <button className="ox-btn" onClick={() => setOverrides((o) => ({ ...o, [m.id]: true }))}>Override</button>}
                  {overrides[m.id] && <span className="ox-note">Override requested</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="ox-note">Matching scores above are sample data. BACKEND: GET /api/dispatch/matching-log, and POST /api/rides/{'{id}'}/override to take a ride away from the matcher.</p>

      <p className="ox-note">The driver replies here are simulated. In production, the backend should run the dispatch and this page should only show its state.</p>
    </div>
  );
}