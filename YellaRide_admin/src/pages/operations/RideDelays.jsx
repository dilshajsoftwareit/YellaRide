import './RideDelays.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, Filter, Table, ViewButton } from './OpsShared';
import { buildDelays, DELAY_REASONS, formatTime, nextId } from './opsLogic';
import { duration } from './opsLogic';

export default function RideDelays({ data, now, openRide, goTo }) {
  const { rideRecords, rideHistory, addRideHistory, delayMeta, setDelayMeta, incidents, setIncidents, operator, log } = data;
  const [type, setType] = useState('All');
  const [message, setMessage] = useState('');
  const delays = buildDelays(rideRecords, rideHistory, now);
  const shown = delays.filter(d => type === 'All' || d.type === type);
  const minutesOf = list => (list.length ? Math.round(list.reduce((t, d) => t + d.minutes, 0) / list.length) : 0);

  const setMeta = (id, changes) => setDelayMeta(previous => ({ ...previous, [id]: { ...previous[id], ...changes } }));

  const notify = d => {
    // BACKEND: POST /api/rides/{id}/notify-delay sends the SMS or push message.
    setMeta(d.id, { notifiedAt: Date.now() });
    addRideHistory(d.rideId, `Delay notice sent to ${d.ride.passenger}`);
    log(`${d.rideId}: delay notice sent to passenger`);
    setMessage(`Delay notice recorded for ${d.ride.passenger}. A real SMS or app message is sent by the backend.`);
  };

  const escalate = d => {
    const id = nextId('INC', incidents, 3001);
    setIncidents(previous => [...previous, {
      id, type: 'Ride delay', severity: d.severity, status: 'Open', rideId: d.rideId, title: `${d.type}: ${d.rideId} is ${d.minutes} min late`,
      description: `${d.cause}. Reason noted: ${delayMeta[d.id]?.reason || 'not recorded'}.`, owner: '', createdBy: operator, createdAt: Date.now(), escalatedToSupport: false,
      timeline: [{ at: Date.now(), by: operator, text: 'Incident created from a ride delay' }]
    }]);
    setMeta(d.id, { escalated: id });
    addRideHistory(d.rideId, `Delay escalated as incident ${id}`);
    log(`${d.rideId}: delay escalated as ${id}`);
    setMessage(`Created incident ${id}.`);
  };

  return (
    <>
      <PageTitle title="Ride Delay Management" text="Find rides that are late and decide what to do about them." />
      <Stats items={[
        { label: 'Delayed Rides', value: delays.length, tone: delays.length ? 'warn' : '' },
        { label: 'Critical / High', value: delays.filter(d => d.severity === 'Critical' || d.severity === 'High').length, tone: 'bad' },
        { label: 'Late Pickups', value: delays.filter(d => d.type === 'Late pickup').length, onClick: () => setType('Late pickup') },
        { label: 'Not Started', value: delays.filter(d => d.type === 'Ride not started').length, onClick: () => setType('Ride not started') },
        { label: 'Running Late', value: delays.filter(d => d.type === 'Running late').length, onClick: () => setType('Running late') },
        { label: 'Average Delay', value: duration(minutesOf(delays) * 60000) }
      ]} />

      {message && <p className="ops-message" role="status">{message}</p>}

      <Panel title="Delayed Rides" text="Worst first. A waiting request counts as late after 5 minutes, an assigned ride that has not started after 10 minutes.">
        <div className="driver-toolbar"><Filter label="Delay types" value={type} onChange={setType} options={['Late pickup', 'Ride not started', 'Running late']} /></div>
        <Table
          headers={['Ride', 'Passenger', 'Driver', 'Type', 'Late By', 'Severity', 'Cause', 'Reason', 'Actions']}
          empty="No delayed rides right now."
          rows={shown.map(d => {
            const meta = delayMeta[d.id] || {};
            return (
              <tr key={d.id}>
                <td><ViewButton onClick={() => openRide(d.rideId)}>{d.rideId}</ViewButton></td>
                <td>{d.ride.passenger}</td><td>{d.ride.driver || 'Not Assigned'}</td><td>{d.type}</td>
                <td><strong>{duration(d.minutes * 60000)}</strong></td><td><Badge value={d.severity} /></td><td>{d.cause}</td>
                <td>
                  <select className="chart-select" aria-label={`Delay reason for ${d.rideId}`} value={meta.reason || ''} onChange={e => setMeta(d.id, { reason: e.target.value })}>
                    <option value="">Select</option>{DELAY_REASONS.map(r => <option key={r}>{r}</option>)}
                  </select>
                </td>
                <td><div className="om-actions">
                  <ViewButton onClick={() => (d.type === 'Late pickup' ? goTo('Driver Dispatch & Allocation') : openRide(d.rideId))}>{d.type === 'Late pickup' ? 'Dispatch' : 'Reassign'}</ViewButton>
                  <button type="button" className="driver-action" onClick={() => notify(d)}>{meta.notifiedAt ? `Notified ${formatTime(meta.notifiedAt)}` : 'Notify passenger'}</button>
                  {meta.escalated ? <Badge value="Escalated" /> : <button type="button" className="driver-action block-action" onClick={() => escalate(d)}>Escalate</button>}
                </div></td>
              </tr>
            );
          })}
        />
      </Panel>
    </>
  );
}
