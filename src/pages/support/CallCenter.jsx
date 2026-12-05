import { useEffect, useMemo, useState } from 'react';
import { seedCalls } from '../../data/supportSeed';
import { logAction } from '../../config/audit';

const CALLS_KEY = 'yellaride_support_calls_v2';
const TICKETS_KEY = 'yellaride_support_tickets_v2';
const MIN = 60000;
const OUTCOMES = ['Resolved on call', 'Ticket created', 'Escalated to Operations', 'Callback needed', 'Missed'];
const REASONS = ['Payment', 'Ride', 'Driver', 'Technical', 'Earnings', 'KYC', 'Safety'];

const load = (key, fallback) => {
  try { const raw = localStorage.getItem(key); if (raw) return JSON.parse(raw); } catch { /* use fallback */ }
  return fallback;
};
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const ago = (ms, now) => { const m = Math.max(0, Math.round((now - ms) / MIN)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };

export default function CallCenter({ passengers, drivers, rideRecords, user, onOpenTickets }) {
  const [calls, setCalls] = useState(() => load(CALLS_KEY, seedCalls()));
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState('All');
  const [outcome, setOutcome] = useState('All');
  const [session, setSession] = useState(null); // the call on screen: { person, direction, stage, started }
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => { localStorage.setItem(CALLS_KEY, JSON.stringify(calls)); }, [calls]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const agent = user?.name || 'Support Agent';
  const people = useMemo(() => [
    ...passengers.map(p => ({ name: p.name, type: 'Passenger', phone: p.phone, status: p.status })),
    ...drivers.filter(d => d.status === 'Approved').map(d => ({ name: d.name, type: 'Driver', phone: d.phone, status: d.status }))
  ], [passengers, drivers]);

  const rows = calls.filter(c =>
    (direction === 'All' || c.direction === direction) && (outcome === 'All' || c.outcome === outcome) &&
    [c.id, c.who, c.phone, c.rideId, c.ticketId, c.reason].some(v => String(v).toLowerCase().includes(search.trim().toLowerCase())));

  const answered = calls.filter(c => c.seconds > 0);
  const missed = calls.filter(c => c.outcome === 'Missed').length;
  const avg = answered.length ? Math.round(answered.reduce((t, c) => t + c.seconds, 0) / answered.length) : 0;

  const startCall = (person, dir) => setSession({ person, direction: dir, stage: dir === 'Inbound' ? 'ringing' : 'live', started: dir === 'Inbound' ? 0 : Date.now() });
  const simulateIncoming = () => startCall(people[Math.floor(Math.random() * people.length)], 'Inbound');

  const saveCall = ({ reason, outcome: result, notes, makeTicket, rideId }) => {
    const { person, direction: dir, started } = session;
    const seconds = result === 'Missed' || !started ? 0 : Math.round((Date.now() - started) / 1000);
    let ticketId = '';
    if (makeTicket) {
      const saved = load(TICKETS_KEY, []);
      const next = 1000 + 13 + saved.filter(t => String(t.id).startsWith('TKT-')).length + Math.floor(Math.random() * 40);
      ticketId = `TKT-${next}`;
      const ticket = { id: ticketId, userType: person.type, passenger: person.name, issue: notes.trim() || `${reason} issue reported by phone`, category: reason, priority: reason === 'Safety' ? 'Urgent' : 'Medium', status: 'Open', date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), assignedTo: agent, channel: 'Call', replies: [], resolutionNote: '' };
      localStorage.setItem(TICKETS_KEY, JSON.stringify([ticket, ...saved]));
    }
    setCalls(prev => [{ id: `CALL-${9000 + prev.length + 1}`, at: Date.now(), direction: dir, who: person.name, type: person.type, phone: person.phone, rideId, reason, agent, seconds, outcome: result, ticketId, notes }, ...prev]);
    const ticketNote = ticketId ? `, ticket ${ticketId} created` : '';
    logAction(user, `${dir} call with ${person.name}: ${result}${ticketNote}`, 'Support');
    setSession(null);
  };

  return (
    <div className="call-center">
      <div className="call-head">
        <div><h2>Call Center</h2><p>Every phone conversation with passengers and drivers, linked to the ride and the ticket.</p></div>
        <div className="call-actions">
          <button type="button" className="call-btn primary" onClick={simulateIncoming}>📲 Simulate incoming call</button>
        </div>
      </div>

      <div className="call-stats">
        <div><span>Calls today</span><b>{calls.length}</b></div>
        <div><span>Inbound</span><b>{calls.filter(c => c.direction === 'Inbound').length}</b></div>
        <div><span>Missed</span><b className={missed ? 'bad' : ''}>{missed}</b></div>
        <div><span>Avg handling time</span><b>{clock(avg)}</b></div>
        <div><span>Tickets from calls</span><b>{calls.filter(c => c.ticketId).length}</b></div>
      </div>

      <div className="call-toolbar">
        <input placeholder="Search caller, phone, ride or ticket" value={search} onChange={e => setSearch(e.target.value)} />
        <select value={direction} onChange={e => setDirection(e.target.value)}><option>All</option><option>Inbound</option><option>Outbound</option></select>
        <select value={outcome} onChange={e => setOutcome(e.target.value)}><option>All</option>{OUTCOMES.map(o => <option key={o}>{o}</option>)}</select>
      </div>

      <div className="call-table-wrap">
        <table className="call-table">
          <thead><tr>{['Call', 'When', 'Caller', 'Reason', 'Ride', 'Agent', 'Duration', 'Outcome', 'Ticket', ''].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length ? rows.map(c => (
              <tr key={c.id}>
                <td><b>{c.id}</b><br /><small className={c.direction === 'Inbound' ? 'in' : 'out'}>{c.direction === 'Inbound' ? '↙ Inbound' : '↗ Outbound'}</small></td>
                <td>{ago(c.at, now)}</td>
                <td>{c.who}<br /><small>{c.type} · {c.phone}</small></td>
                <td>{c.reason}</td>
                <td>{c.rideId || '-'}</td>
                <td>{c.agent}</td>
                <td>{c.seconds ? clock(c.seconds) : '-'}</td>
                <td><span className={`call-pill ${c.outcome === 'Missed' ? 'bad' : c.outcome.startsWith('Escalated') ? 'warn' : 'good'}`}>{c.outcome}</span></td>
                <td>{c.ticketId ? <button type="button" className="call-link" onClick={onOpenTickets}>{c.ticketId}</button> : '-'}</td>
                <td><button type="button" className="call-btn small" onClick={() => startCall({ name: c.who, type: c.type, phone: c.phone }, 'Outbound')}>Call back</button></td>
              </tr>
            )) : <tr><td colSpan={10} className="call-empty">No calls match these filters.</td></tr>}
          </tbody>
        </table>
      </div>

      {session && <CallWindow session={session} setSession={setSession} rides={rideRecords} onSave={saveCall} now={now} />}
    </div>
  );
}

function CallWindow({ session, setSession, rides, onSave, now }) {
  const { person, direction, stage, started } = session;
  const [form, setForm] = useState({ reason: 'Ride', outcome: 'Resolved on call', notes: '', makeTicket: false, rideId: '' });
  const set = patch => setForm(f => ({ ...f, ...patch }));

  const own = rides.filter(r => r.passenger === person.name || r.driver === person.name);
  const recent = own.slice(0, 3);
  const activeRide = own.find(r => r.status === 'Ongoing' || r.status === 'Pending');
  const tickets = load(TICKETS_KEY, []).filter(t => t.passenger === person.name && t.status !== 'Resolved').length;
  const secs = started ? Math.round((now - started) / 1000) : 0;

  return (
    <div className="call-overlay">
      <div className="call-window" role="dialog" aria-label="Call window">
        <div className={`call-top ${stage}`}>
          <div className="call-avatar">{person.name.slice(0, 1)}</div>
          <div>
            <h3>{person.name}</h3>
            <p>{person.type} · {person.phone}</p>
            <p className="call-state">
              {stage === 'ringing' ? '📲 Incoming call…' : stage === 'live' ? `🟢 ${direction} call · ${clock(secs)}` : '📝 Call wrap-up'}
            </p>
          </div>
        </div>

        <div className="call-profile">
          <div><span>Active ride</span><b>{activeRide ? `${activeRide.id} (${activeRide.status})` : 'None'}</b></div>
          <div><span>Open tickets</span><b>{tickets}</b></div>
          <div><span>Recent rides</span><b>{recent.length ? recent.map(r => r.id).join(', ') : 'None'}</b></div>
        </div>
        {recent.length > 0 && (
          <ul className="call-rides">
            {recent.map(r => <li key={r.id}>{r.id} · {r.pickup} → {r.drop} · ₹{r.fare} · {r.status}</li>)}
          </ul>
        )}

        {stage === 'ringing' && (
          <div className="call-buttons">
            <button type="button" className="call-btn danger" onClick={() => { setSession({ ...session, stage: 'wrap', started: 0 }); set({ outcome: 'Missed' }); }}>Decline</button>
            <button type="button" className="call-btn primary" onClick={() => setSession({ ...session, stage: 'live', started: Date.now() })}>Answer</button>
          </div>
        )}
        {stage === 'live' && (
          <div className="call-buttons">
            <span className="call-note">Masked number: the caller never sees your personal phone.</span>
            <button type="button" className="call-btn danger" onClick={() => setSession({ ...session, stage: 'wrap' })}>End call</button>
          </div>
        )}
        {stage === 'wrap' && (
          <div className="call-form">
            <label>Reason<select value={form.reason} onChange={e => set({ reason: e.target.value })}>{REASONS.map(r => <option key={r}>{r}</option>)}</select></label>
            <label>Related ride<select value={form.rideId} onChange={e => set({ rideId: e.target.value })}><option value="">None</option>{own.map(r => <option key={r.id} value={r.id}>{r.id} · {r.pickup} → {r.drop}</option>)}</select></label>
            <label>Outcome<select value={form.outcome} onChange={e => set({ outcome: e.target.value })}>{OUTCOMES.map(o => <option key={o}>{o}</option>)}</select></label>
            <label className="wide">Notes<textarea rows={3} value={form.notes} placeholder="What did the caller say? What did you do?" onChange={e => set({ notes: e.target.value })} /></label>
            <label className="check"><input type="checkbox" checked={form.makeTicket} onChange={e => set({ makeTicket: e.target.checked, outcome: e.target.checked ? 'Ticket created' : form.outcome })} />Create a support ticket from this call</label>
            <div className="call-buttons">
              <button type="button" className="call-btn" onClick={() => setSession(null)}>Discard</button>
              <button type="button" className="call-btn primary" onClick={() => onSave(form)}>Save call</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
