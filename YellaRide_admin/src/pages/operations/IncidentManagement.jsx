import './IncidentManagement.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, SearchBox, Filter, Table, ViewButton } from './OpsShared';
import { Modal, Section, Facts, Timeline } from './OpsShared';
import { formatTime, nextId, SEVERITY_RANK } from './opsLogic';
import { INCIDENT_TYPES } from '../../data/opsModules';

const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];
const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const blank = { type: INCIDENT_TYPES[0], severity: 'Medium', rideId: '', title: '', description: '', owner: '' };

export default function IncidentManagement({ data, openRide }) {
  const { incidents, setIncidents, staff, operator, log, rideRecords } = data;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [severity, setSeverity] = useState('All');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [note, setNote] = useState('');
  const term = search.trim().toLowerCase();

  const shown = incidents
    .filter(i => (status === 'All' || i.status === status) && (severity === 'All' || i.severity === severity) &&
      [i.id, i.title, i.rideId, i.type, i.owner].some(v => String(v || '').toLowerCase().includes(term)))
    .sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.createdAt - a.createdAt);
  const current = incidents.find(i => i.id === openId);
  const open = incidents.filter(i => i.status === 'Open' || i.status === 'In Progress');

  const update = (id, changes, text) => {
    setIncidents(previous => previous.map(i => (i.id === id ? { ...i, ...changes, timeline: [...i.timeline, { at: Date.now(), by: operator, text }] } : i)));
    log(`${id}: ${text}`);
  };

  const create = () => {
    if (!form.title.trim()) { setError('Give the incident a short title.'); return; }
    if (form.rideId.trim() && !rideRecords.some(r => r.id === form.rideId.trim())) { setError('That ride ID was not found. Leave it empty if there is no ride.'); return; }
    const id = nextId('INC', incidents, 3001);
    setIncidents(previous => [{
      id, type: form.type, severity: form.severity, status: form.owner ? 'In Progress' : 'Open', rideId: form.rideId.trim(), title: form.title.trim(),
      description: form.description.trim(), owner: form.owner, createdBy: operator, createdAt: Date.now(), escalatedToSupport: false,
      timeline: [{ at: Date.now(), by: operator, text: 'Incident created' }]
    }, ...previous]);
    log(`${id}: incident created`);
    setForm(null); setError('');
  };

  return (
    <>
      <PageTitle title="Incident Management" text="Create, track and close operational incidents.">
        <button type="button" className="driver-action approve-action" onClick={() => { setForm({ ...blank }); setError(''); }}>New incident</button>
      </PageTitle>

      <Stats items={[
        { label: 'Open Incidents', value: open.length, tone: open.length ? 'warn' : '', onClick: () => setStatus('Open') },
        { label: 'High / Critical', value: open.filter(i => i.severity === 'High' || i.severity === 'Critical').length, tone: 'bad', onClick: () => setSeverity('High') },
        { label: 'Unassigned', value: open.filter(i => !i.owner).length, note: 'No owner yet' },
        { label: 'Raised to Support', value: incidents.filter(i => i.escalatedToSupport).length, note: 'Support handles the customer side' },
        { label: 'Resolved / Closed', value: incidents.filter(i => i.status === 'Resolved' || i.status === 'Closed').length, onClick: () => setStatus('Resolved') }
      ]} />

      <Panel title="Incidents">
        <div className="driver-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Search incident, ride, owner or title" />
          <Filter label="Statuses" value={status} onChange={setStatus} options={STATUSES} />
          <Filter label="Severities" value={severity} onChange={setSeverity} options={SEVERITIES} />
        </div>
        <Table
          headers={['Incident', 'Type', 'Title', 'Ride', 'Severity', 'Status', 'Owner', 'Created', 'Action']}
          empty="No incidents match these filters."
          rows={shown.map(i => (
            <tr key={i.id}>
              <td className="ride-id">{i.id}</td><td>{i.type}</td><td>{i.title}</td>
              <td>{i.rideId ? <ViewButton onClick={() => openRide(i.rideId)}>{i.rideId}</ViewButton> : '—'}</td>
              <td><Badge value={i.severity} /></td><td><Badge value={i.status} /></td><td>{i.owner || 'Unassigned'}</td>
              <td>{formatTime(i.createdAt)}</td>
              <td><ViewButton onClick={() => { setOpenId(i.id); setNote(''); }}>Open</ViewButton></td>
            </tr>
          ))}
        />
      </Panel>

      {current && (
        <Modal title={`${current.id} · ${current.title}`} badge={current.status} onClose={() => setOpenId(null)}>
          <Section>
            <Facts items={[['Type', current.type], ['Severity', current.severity], ['Ride', current.rideId], ['Owner', current.owner || 'Unassigned'],
              ['Created by', current.createdBy], ['Created', formatTime(current.createdAt)], ['Support', current.escalatedToSupport ? 'Raised to Support' : 'Not raised']]} />
            {current.description && <p style={{ marginTop: 12 }}>{current.description}</p>}
          </Section>
          {current.status !== 'Closed' && (
            <Section title="Update">
              <div className="ops-row">
                <select className="chart-select" aria-label="Owner" value={current.owner} onChange={e => update(current.id, { owner: e.target.value, status: current.status === 'Open' ? 'In Progress' : current.status }, `Owner set to ${e.target.value}`)}>
                  <option value="">Assign owner</option>
                  {staff.map(p => <option key={p.id}>{p.name}</option>)}
                </select>
                <select className="chart-select" aria-label="Status" value={current.status} onChange={e => update(current.id, { status: e.target.value }, `Status changed to ${e.target.value}`)}>
                  {STATUSES.map(s => <option key={s}>{s}</option>)}
                </select>
                <select className="chart-select" aria-label="Severity" value={current.severity} onChange={e => update(current.id, { severity: e.target.value }, `Severity changed to ${e.target.value}`)}>
                  {SEVERITIES.map(s => <option key={s}>{s}</option>)}
                </select>
                {!current.escalatedToSupport && <button type="button" className="driver-action" onClick={() => update(current.id, { escalatedToSupport: true }, 'Raised to Support')}>Raise to Support</button>}
              </div>
              <div className="ops-row" style={{ marginTop: 10 }}>
                <input className="ops-input ops-grow" aria-label="Add a note" placeholder="Add a note to the timeline" value={note} onChange={e => setNote(e.target.value)} />
                <button type="button" className="driver-action" disabled={!note.trim()} onClick={() => { update(current.id, {}, note.trim()); setNote(''); }}>Add note</button>
              </div>
            </Section>
          )}
          <Section title="Timeline"><Timeline items={[...current.timeline].reverse()} /></Section>
        </Modal>
      )}

      {form && (
        <Modal title="New incident" onClose={() => setForm(null)}>
          <Section>
            <div className="om-form">
              <div><label htmlFor="inc-type">Type</label><select id="inc-type" className="chart-select" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>{INCIDENT_TYPES.map(t => <option key={t}>{t}</option>)}</select></div>
              <div><label htmlFor="inc-sev">Severity</label><select id="inc-sev" className="chart-select" value={form.severity} onChange={e => setForm({ ...form, severity: e.target.value })}>{SEVERITIES.map(t => <option key={t}>{t}</option>)}</select></div>
              <div><label htmlFor="inc-ride">Ride ID (optional)</label><input id="inc-ride" className="ops-input" value={form.rideId} onChange={e => setForm({ ...form, rideId: e.target.value })} placeholder="YR-2002" /></div>
              <div><label htmlFor="inc-owner">Owner (optional)</label><select id="inc-owner" className="chart-select" value={form.owner} onChange={e => setForm({ ...form, owner: e.target.value })}><option value="">Unassigned</option>{staff.map(p => <option key={p.id}>{p.name}</option>)}</select></div>
              <div className="wide"><label htmlFor="inc-title">Title</label><input id="inc-title" className="ops-input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
              <div className="wide"><label htmlFor="inc-desc">What happened</label><textarea id="inc-desc" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
            </div>
            {error && <p className="om-error" role="alert">{error}</p>}
            <div className="om-actions" style={{ marginTop: 12 }}>
              <button type="button" className="driver-action approve-action" onClick={create}>Create incident</button>
              <button type="button" className="driver-action" onClick={() => setForm(null)}>Cancel</button>
            </div>
          </Section>
        </Modal>
      )}
    </>
  );
}
