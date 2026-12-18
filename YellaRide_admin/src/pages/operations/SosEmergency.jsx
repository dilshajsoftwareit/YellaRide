import './SosEmergency.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, Filter, Table, ViewButton } from './OpsShared';
import { Modal, Section, Facts, Timeline, CallButton } from './OpsShared';
import { ago, formatTime, nextId } from './opsLogic';

const STATUSES = ['Active', 'Responding', 'Resolved'];
const RESPONSES = ['Called passenger', 'Called driver', 'Emergency contact informed', 'Police informed', 'Ambulance sent', 'Replacement vehicle sent'];

export default function SosEmergency({ data, now, openRide, goTo }) {
  const { sos, setSos, staff, operator, log, rideRecords, setIncidents, incidents } = data;
  const [status, setStatus] = useState('All');
  const [openId, setOpenId] = useState(null);
  const [note, setNote] = useState('');
  const [resolution, setResolution] = useState('');
  const [newForm, setNewForm] = useState(null);
  const [error, setError] = useState('');

  const active = sos.filter(s => s.status === 'Active');
  const shown = sos.filter(s => status === 'All' || s.status === status).sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || b.raisedAt - a.raisedAt);
  const current = sos.find(s => s.id === openId);

  const change = (id, changes, text) => {
    setSos(previous => previous.map(s => (s.id === id ? { ...s, ...changes, timeline: [...s.timeline, { at: Date.now(), by: operator, text }] } : s)));
    log(`${id}: ${text}`);
  };
  const take = s => change(s.id, { status: 'Responding', owner: operator }, 'Took ownership and started responding');
  const addNote = (s, text) => { if (!text.trim()) return; change(s.id, {}, text.trim()); setNote(''); };
  const resolve = s => {
    if (!resolution.trim()) { setError('Write how this was resolved.'); return; }
    change(s.id, { status: 'Resolved', resolution: resolution.trim() }, `Resolved: ${resolution.trim()}`);
    setResolution(''); setError('');
  };
  const escalate = s => {
    const id = nextId('INC', incidents, 3001);
    setIncidents(previous => [...previous, {
      id, type: 'Accident', severity: 'Critical', status: 'Open', rideId: s.rideId, title: `Escalated from ${s.id}`,
      description: `SOS at ${s.location}. Raised by ${s.raisedBy}.`, owner: '', createdBy: operator, createdAt: Date.now(), escalatedToSupport: false,
      timeline: [{ at: Date.now(), by: operator, text: `Incident created from ${s.id}` }]
    }]);
    change(s.id, {}, `Escalated to incident ${id}`);
    goTo('Incident Management');
  };

  const submitNew = () => {
    const ride = rideRecords.find(r => r.id === newForm.rideId.trim());
    if (!ride) { setError('Enter a valid ride ID, for example YR-2002.'); return; }
    const id = nextId('SOS', sos, 5001);
    setSos(previous => [{
      id, rideId: ride.id, raisedBy: newForm.raisedBy, passenger: ride.passenger, driver: ride.driver, passengerPhone: ride.passengerPhone, driverPhone: ride.driverPhone,
      location: newForm.location || ride.pickup, position: null, severity: 'Critical', status: 'Active', raisedAt: Date.now(), owner: '',
      timeline: [{ at: Date.now(), by: operator, text: `SOS logged by operator (reported by ${newForm.raisedBy.toLowerCase()} on a call)` }]
    }, ...previous]);
    log(`${id}: SOS logged for ride ${ride.id}`);
    setNewForm(null); setError('');
  };

  return (
    <>
      <PageTitle title="SOS & Emergency Management" text="Respond to safety emergencies raised during rides.">
        <button type="button" className="driver-action approve-action" onClick={() => { setNewForm({ rideId: '', raisedBy: 'Passenger', location: '' }); setError(''); }}>Log SOS from a call</button>
      </PageTitle>

      {active.length > 0 && (
        <div className="om-sos-live" role="alert">
          {active.length} active SOS {active.length > 1 ? 'alerts need' : 'alert needs'} a response now.
        </div>
      )}

      <Stats items={[
        { label: 'Active SOS', value: active.length, tone: active.length ? 'bad' : '', note: 'Nobody responding yet', onClick: () => setStatus('Active') },
        { label: 'Responding', value: sos.filter(s => s.status === 'Responding').length, tone: 'warn', onClick: () => setStatus('Responding') },
        { label: 'Resolved', value: sos.filter(s => s.status === 'Resolved').length, onClick: () => setStatus('Resolved') },
        { label: 'Total SOS', value: sos.length, onClick: () => setStatus('All') }
      ]} />

      <Panel title="SOS Alerts" text="Active alerts first. In production these arrive live from the rider and driver apps.">
        <div className="driver-toolbar"><Filter label="Statuses" value={status} onChange={setStatus} options={STATUSES} /></div>
        <Table
          headers={['SOS', 'Ride', 'Raised By', 'Passenger', 'Driver', 'Location', 'Raised', 'Status', 'Owner', 'Action']}
          empty="No SOS alerts match this filter."
          rows={shown.map(s => (
            <tr key={s.id}>
              <td className="ride-id">{s.id}</td>
              <td><ViewButton onClick={() => openRide(s.rideId)}>{s.rideId}</ViewButton></td>
              <td>{s.raisedBy}</td><td>{s.passenger}</td><td>{s.driver}</td><td>{s.location}</td>
              <td>{ago(s.raisedAt, now)}</td><td><Badge value={s.status} /></td><td>{s.owner || '—'}</td>
              <td><div className="om-actions">
                {s.status === 'Active' && <button type="button" className="driver-action approve-action" onClick={() => take(s)}>Respond</button>}
                <ViewButton onClick={() => { setOpenId(s.id); setError(''); }}>Open</ViewButton>
              </div></td>
            </tr>
          ))}
        />
      </Panel>

      {current && (
        <Modal title={`${current.id} · Ride ${current.rideId}`} badge={current.status} onClose={() => setOpenId(null)}>
          <Section>
            <Facts items={[['Raised by', current.raisedBy], ['Severity', current.severity], ['Location', current.location], ['Raised', formatTime(current.raisedAt)],
              ['Passenger', `${current.passenger} (${current.passengerPhone || 'no number'})`], ['Driver', `${current.driver} (${current.driverPhone || 'no number'})`], ['Owner', current.owner]]} />
            <div className="om-actions" style={{ marginTop: 12 }}>
              <CallButton phone={current.passengerPhone} label="Call passenger" />
              <CallButton phone={current.driverPhone} label="Call driver" />
              <ViewButton onClick={() => { setOpenId(null); openRide(current.rideId); }}>Open ride</ViewButton>
            </div>
          </Section>

          {current.status !== 'Resolved' && (
            <Section title="Response">
              {current.status === 'Active' && <button type="button" className="driver-action approve-action" onClick={() => take(current)}>I am responding</button>}
              <div className="om-actions" style={{ margin: '10px 0' }}>
                {RESPONSES.map(r => <button key={r} type="button" className="driver-action" onClick={() => change(current.id, {}, r)}>{r}</button>)}
              </div>
              <div className="ops-row">
                <input className="ops-input ops-grow" aria-label="Add a note" placeholder="Add a note" value={note} onChange={e => setNote(e.target.value)} />
                <button type="button" className="driver-action" disabled={!note.trim()} onClick={() => addNote(current, note)}>Add note</button>
              </div>
              <h3>Assign owner</h3>
              <select className="chart-select" aria-label="Owner" value={current.owner} onChange={e => change(current.id, { owner: e.target.value }, `Owner set to ${e.target.value}`)}>
                <option value="">Choose a person</option>
                {staff.filter(p => p.onDuty).map(p => <option key={p.id}>{p.name}</option>)}
              </select>
              <h3>Resolve</h3>
              <div className="ops-row">
                <input className="ops-input ops-grow" aria-label="How was it resolved" placeholder="How was it resolved?" value={resolution} onChange={e => setResolution(e.target.value)} />
                <button type="button" className="driver-action approve-action" onClick={() => resolve(current)}>Mark resolved</button>
                <button type="button" className="driver-action block-action" onClick={() => escalate(current)}>Escalate to incident</button>
              </div>
              {error && <p className="om-error" role="alert">{error}</p>}
            </Section>
          )}
          {current.resolution && <Section title="Resolution"><p>{current.resolution}</p></Section>}
          <Section title="Timeline"><Timeline items={[...current.timeline].reverse()} /></Section>
        </Modal>
      )}

      {newForm && (
        <Modal title="Log SOS from a call" onClose={() => setNewForm(null)}>
          <Section>
            <div className="om-form">
              <div><label htmlFor="sos-ride">Ride ID</label><input id="sos-ride" className="ops-input" value={newForm.rideId} onChange={e => setNewForm({ ...newForm, rideId: e.target.value })} placeholder="YR-2002" /></div>
              <div><label htmlFor="sos-by">Reported by</label><select id="sos-by" className="chart-select" value={newForm.raisedBy} onChange={e => setNewForm({ ...newForm, raisedBy: e.target.value })}><option>Passenger</option><option>Driver</option><option>Other</option></select></div>
              <div className="wide"><label htmlFor="sos-loc">Location (optional)</label><input id="sos-loc" className="ops-input" value={newForm.location} onChange={e => setNewForm({ ...newForm, location: e.target.value })} /></div>
            </div>
            {error && <p className="om-error" role="alert">{error}</p>}
            <div className="om-actions" style={{ marginTop: 12 }}>
              <button type="button" className="driver-action block-action" onClick={submitNew}>Create SOS</button>
              <button type="button" className="driver-action" onClick={() => setNewForm(null)}>Cancel</button>
            </div>
          </Section>
        </Modal>
      )}
    </>
  );
}
