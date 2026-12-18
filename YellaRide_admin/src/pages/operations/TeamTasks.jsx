import './TeamTasks.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, Filter, Table, ViewButton } from './OpsShared';
import { Modal, Section } from './OpsShared';
import { formatTime, nextId, until } from './opsLogic';

const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES = ['Open', 'In Progress', 'Done'];
const LINKS = { Ride: 'Ride Management', Incident: 'Incident Management', SOS: 'SOS & Emergency Management', General: null };
const toLocalInput = ms => { const d = new Date(ms - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };

export default function TeamTasks({ data, now, openRide, goTo }) {
  const { tasks, setTasks, staff, setStaff, operator, log, opsLog } = data;
  const [status, setStatus] = useState('All');
  const [assignee, setAssignee] = useState('All');
  const [mine, setMine] = useState(false);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');

  const shown = tasks
    .filter(t => (status === 'All' || t.status === status) && (assignee === 'All' || t.assignee === assignee) && (!mine || t.assignee === operator))
    .sort((a, b) => Number(a.status === 'Done') - Number(b.status === 'Done') || a.due - b.due);
  const live = tasks.filter(t => t.status !== 'Done');

  const setTaskStatus = (t, next) => {
    setTasks(previous => previous.map(x => (x.id === t.id ? { ...x, status: next, doneAt: next === 'Done' ? Date.now() : undefined } : x)));
    log(`${t.id}: marked ${next}`);
  };
  const toggleDuty = person => {
    setStaff(previous => previous.map(p => (p.id === person.id ? { ...p, onDuty: !p.onDuty } : p)));
    log(`${person.name} is now ${person.onDuty ? 'off duty' : 'on duty'}`);
  };
  const create = () => {
    if (!form.title.trim()) { setError('Write what needs to be done.'); return; }
    if (!form.assignee) { setError('Choose who will do it.'); return; }
    const due = new Date(form.due).getTime();
    if (Number.isNaN(due)) { setError('Choose a due date and time.'); return; }
    const id = nextId('TSK', tasks, 4001);
    setTasks(previous => [...previous, { id, title: form.title.trim(), assignee: form.assignee, priority: form.priority, status: 'Open', due, linkType: form.linkType, linkId: form.linkId.trim(), createdBy: operator, createdAt: Date.now() }]);
    log(`${id}: task created for ${form.assignee}`);
    setForm(null); setError('');
  };
  const openLink = t => {
    if (t.linkType === 'Ride' && t.linkId) openRide(t.linkId);
    else if (LINKS[t.linkType]) goTo(LINKS[t.linkType]);
  };

  return (
    <>
      <PageTitle title="Operations Team & Task Management" text="Assign work, see who is on duty and track what the team did.">
        <button type="button" className="driver-action approve-action" onClick={() => { setForm({ title: '', assignee: operator, priority: 'Medium', due: toLocalInput(Date.now() + 60 * 60000), linkType: 'General', linkId: '' }); setError(''); }}>New task</button>
      </PageTitle>

      <Stats items={[
        { label: 'My Open Tasks', value: live.filter(t => t.assignee === operator).length, onClick: () => { setMine(true); setStatus('All'); } },
        { label: 'Open Tasks', value: live.length, onClick: () => { setMine(false); setStatus('Open'); } },
        { label: 'In Progress', value: live.filter(t => t.status === 'In Progress').length, onClick: () => setStatus('In Progress') },
        { label: 'Overdue', value: live.filter(t => t.due < now).length, tone: live.some(t => t.due < now) ? 'bad' : '' },
        { label: 'Done', value: tasks.filter(t => t.status === 'Done').length, onClick: () => setStatus('Done') },
        { label: 'On Duty', value: staff.filter(p => p.onDuty).length, note: `of ${staff.length} staff` }
      ]} />

      <div className="ops-grid">
        <Panel title="Team on Duty" text="Turn a person on or off duty at shift change">
          <ul className="ops-list">
            {staff.map(p => (
              <li key={p.id}>
                <span className="ops-grow"><strong>{p.name}</strong><small>{p.role} · {p.shift} shift · {live.filter(t => t.assignee === p.name).length} open tasks</small></span>
                <Badge value={p.onDuty ? 'Available' : 'Offline'} />
                <button type="button" className="driver-action" onClick={() => toggleDuty(p)}>{p.onDuty ? 'End shift' : 'Start shift'}</button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Team Activity Log" text="Who did what, newest first">
          {opsLog.length ? (
            <ul className="ops-list ops-scroll">
              {opsLog.slice(0, 30).map(a => <li key={a.id}><span className="ops-grow">{a.text}<small>{a.by}</small></span><small>{formatTime(a.at)}</small></li>)}
            </ul>
          ) : <p className="ops-muted">Actions taken on SOS alerts, incidents, tasks and delays appear here.</p>}
        </Panel>
      </div>

      <Panel title="Tasks">
        <div className="driver-toolbar">
          <Filter label="Statuses" value={status} onChange={setStatus} options={STATUSES} />
          <Filter label="People" value={assignee} onChange={setAssignee} options={staff.map(p => p.name)} />
          <label className="om-layers"><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} /> Only my tasks</label>
        </div>
        <Table
          headers={['Task', 'Title', 'Assigned To', 'Priority', 'Due', 'Linked To', 'Status', 'Action']}
          empty="No tasks match these filters."
          rows={shown.map(t => (
            <tr key={t.id}>
              <td className="ride-id">{t.id}</td><td>{t.title}</td><td>{t.assignee}</td><td><Badge value={t.priority} /></td>
              <td>{t.status === 'Done' ? '—' : <span style={t.due < now ? { color: '#b91c1c', fontWeight: 700 } : undefined}>{until(t.due, now)}</span>}</td>
              <td>{t.linkType === 'General' ? 'General' : <ViewButton onClick={() => openLink(t)}>{t.linkType} {t.linkId}</ViewButton>}</td>
              <td><Badge value={t.status} /></td>
              <td><div className="om-actions">
                {t.status === 'Open' && <button type="button" className="driver-action" onClick={() => setTaskStatus(t, 'In Progress')}>Start</button>}
                {t.status !== 'Done' && <button type="button" className="driver-action approve-action" onClick={() => setTaskStatus(t, 'Done')}>Done</button>}
                {t.status === 'Done' && <button type="button" className="driver-action" onClick={() => setTaskStatus(t, 'Open')}>Reopen</button>}
              </div></td>
            </tr>
          ))}
        />
      </Panel>

      {form && (
        <Modal title="New task" onClose={() => setForm(null)}>
          <Section>
            <div className="om-form">
              <div className="wide"><label htmlFor="tsk-title">What needs to be done</label><input id="tsk-title" className="ops-input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
              <div><label htmlFor="tsk-who">Assign to</label><select id="tsk-who" className="chart-select" value={form.assignee} onChange={e => setForm({ ...form, assignee: e.target.value })}>{staff.map(p => <option key={p.id}>{p.name}</option>)}</select></div>
              <div><label htmlFor="tsk-pri">Priority</label><select id="tsk-pri" className="chart-select" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select></div>
              <div><label htmlFor="tsk-due">Due</label><input id="tsk-due" type="datetime-local" className="ops-input" value={form.due} onChange={e => setForm({ ...form, due: e.target.value })} /></div>
              <div><label htmlFor="tsk-type">Linked to</label><select id="tsk-type" className="chart-select" value={form.linkType} onChange={e => setForm({ ...form, linkType: e.target.value })}>{Object.keys(LINKS).map(p => <option key={p}>{p}</option>)}</select></div>
              {form.linkType !== 'General' && <div><label htmlFor="tsk-id">{form.linkType} ID</label><input id="tsk-id" className="ops-input" value={form.linkId} onChange={e => setForm({ ...form, linkId: e.target.value })} /></div>}
            </div>
            {error && <p className="om-error" role="alert">{error}</p>}
            <div className="om-actions" style={{ marginTop: 12 }}>
              <button type="button" className="driver-action approve-action" onClick={create}>Create task</button>
              <button type="button" className="driver-action" onClick={() => setForm(null)}>Cancel</button>
            </div>
          </Section>
        </Modal>
      )}
    </>
  );
}
