import './AlertsNotifications.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, Filter, Table, ViewButton } from './OpsShared';
import { buildOpsAlerts } from './opsLogic';

export default function AlertsNotifications({ data, now, openRide, goTo }) {
  const { setAlertStatus, log } = data;
  const [status, setStatus] = useState('New');
  const [priority, setPriority] = useState('All');
  const alerts = buildOpsAlerts(data, now);
  const shown = alerts.filter(a => (status === 'All' || a.status === status) && (priority === 'All' || a.priority === priority));
  const mark = (id, value) => {
    setAlertStatus(previous => ({ ...previous, [id]: value }));
    log(`Alert ${id} marked ${value}`);
  };
  const open = alerts.filter(a => a.status !== 'Handled');

  return (
    <>
      <PageTitle title="Notifications & Alerts" text="Important events that need attention, in one place.">
        <ViewButton onClick={() => goTo('SOS & Emergency Management')}>SOS & Emergency</ViewButton>
      </PageTitle>
      <Stats items={['Critical', 'High', 'Medium', 'Low'].map(p => ({
        label: p, value: open.filter(a => a.priority === p).length,
        tone: p === 'Critical' || p === 'High' ? 'bad' : '', note: 'Not yet handled',
        onClick: () => { setPriority(p); setStatus('All'); }
      }))} />

      <Panel title="Alerts">
        <div className="driver-toolbar">
          <Filter label="Statuses" value={status} onChange={setStatus} options={['New', 'Acknowledged', 'Handled']} />
          <Filter label="Priorities" value={priority} onChange={setPriority} options={['Critical', 'High', 'Medium', 'Low']} />
        </div>
        <Table
          headers={['Priority', 'Type', 'Details', 'Status', 'Actions']}
          empty="No alerts match these filters."
          rows={shown.map(a => (
            <tr key={a.id}>
              <td><Badge value={a.priority} /></td><td>{a.type}</td><td>{a.text}</td><td><Badge value={a.status} /></td>
              <td>
                <div className="ops-row">
                  <ViewButton onClick={() => goTo(a.page)}>Open</ViewButton>
                  {a.rideId && <ViewButton onClick={() => openRide(a.rideId)}>Ride</ViewButton>}
                  {a.status === 'New' && <button type="button" className="driver-action" onClick={() => mark(a.id, 'Acknowledged')}>Acknowledge</button>}
                  {a.status !== 'Handled' && <button type="button" className="driver-action approve-action" onClick={() => mark(a.id, 'Handled')}>Mark handled</button>}
                </div>
              </td>
            </tr>
          ))}
        />
      </Panel>
    </>
  );
}
