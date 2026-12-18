import './RideDispatch.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, Table, ViewButton, PersonCell, VehicleBadge } from './OpsShared';
import { normalizeVehicleName } from './opsMedia';
import { isWaiting, hasDriver, rideTime, duration, whyNotAssignable, areaOf, placeOf, rupees, WAIT_LIMIT_MINUTES } from './opsLogic';

const distanceKm = (a, b) => {
  const x = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(x, b[0] - a[0]) * 111;
};

export default function RideDispatch({ data, now, openRide }) {
  const { rideRecords, setRideRecords, drivers, addRideHistory, ops } = data;
  const [selectedId, setSelectedId] = useState(null);
  const [message, setMessage] = useState('');
  const waiting = rideRecords.filter(isWaiting).sort((a, b) => rideTime(a) - rideTime(b));
  const assigned = rideRecords.filter(r => r.status === 'Pending' && hasDriver(r));
  const ride = waiting.find(r => r.id === selectedId) || waiting[0];

  const candidates = !ride ? [] : drivers
    .map(driver => {
      const problem = whyNotAssignable(driver, ride, rideRecords, drivers, ops);
      const known = areaOf(driver) !== 'Not available';
      const km = known ? distanceKm(placeOf(areaOf(driver)), placeOf(ride.pickup)) : null;
      return { driver, problem, km };
    })
    .sort((a, b) => Number(Boolean(a.problem)) - Number(Boolean(b.problem)) || (a.km ?? 999) - (b.km ?? 999));

  const assign = driver => {
    const problem = whyNotAssignable(driver, ride, rideRecords, drivers, ops);
    if (problem) { setMessage(`Cannot assign ${driver.name}: ${problem}.`); return; }
    if (!window.confirm(`Assign ${driver.name} to ride ${ride.id}?`)) return;
    setRideRecords(previous => previous.map(r =>
      r.id === ride.id ? { ...r, driver: driver.name, driverId: driver.id, driverPhone: driver.phone } : r));
    addRideHistory(ride.id, `Driver assigned: ${driver.name}`);
    setMessage(`${driver.name} assigned to ${ride.id}. Start the ride from "Assigned, not started".`);
    setSelectedId(null);
  };

  return (
    <>
      <PageTitle title="Driver Dispatch & Allocation" text="Find a suitable driver for every ride request." />
      <Stats items={[
        { label: 'Waiting Requests', value: waiting.length, tone: waiting.length ? 'warn' : '' },
        { label: `Waiting over ${WAIT_LIMIT_MINUTES} min`, value: waiting.filter(r => now - rideTime(r) > WAIT_LIMIT_MINUTES * 60000).length, tone: 'bad' },
        { label: 'Assigned, Not Started', value: assigned.length },
        { label: 'Drivers Free to Assign', value: drivers.filter(d => waiting.some(r => !whyNotAssignable(d, r, rideRecords, drivers, ops))).length }
      ]} />

      {message && <p className="ops-message" role="status">{message}</p>}

      <div className="ops-grid ops-live-grid">
        <Panel title="Waiting Requests" text="Oldest first">
          {waiting.length ? (
            <ul className="ops-list ops-scroll tall">
              {waiting.map(r => (
                <li key={r.id} className={ride?.id === r.id ? 'selected' : ''}>
                  <button type="button" className="ops-pick" onClick={() => { setSelectedId(r.id); setMessage(''); }}>
                    <strong>{r.id} · {r.passenger}</strong>
                    <small>{r.pickup} → {r.drop}</small>
                    <small>{normalizeVehicleName(r.vehicle)} · {rupees(r.fare)}</small>
                  </button>
                  <span className="ops-timer">{duration(now - rideTime(r))}</span>
                </li>
              ))}
            </ul>
          ) : <p className="ops-muted">Every ride request has a driver.</p>}
        </Panel>

        <Panel title={ride ? `Drivers for ${ride.id}` : 'Drivers'} text={ride ? `${normalizeVehicleName(ride.vehicle)} needed at ${ride.pickup}. Nearest available first.` : 'Select a waiting request.'}
          actions={ride && <ViewButton onClick={() => openRide(ride.id)}>Ride details</ViewButton>}>
          <Table
            headers={['Driver', 'Vehicle', 'Area', 'Distance', 'Rating', 'Availability', 'Action']}
            empty="No waiting request selected."
            rows={candidates.map(({ driver, problem, km }) => (
              <tr key={driver.id}>
                <td><PersonCell name={driver.name} subtitle={driver.id} role="driver" /></td>
                <td><VehicleBadge type={driver.vehicle} /></td>
                <td>{areaOf(driver)}</td>
                <td>{km === null ? '—' : `${km.toFixed(1)} km`}</td>
                <td>{driver.rating > 0 ? `★ ${driver.rating}` : 'Not rated'}</td>
                <td><Badge value={problem || 'Available'} /></td>
                <td><button type="button" className="driver-action approve-action" disabled={Boolean(problem)} onClick={() => assign(driver)}>Assign</button></td>
              </tr>
            ))}
          />
        </Panel>
      </div>

      <Panel title="Assigned, Not Started" text="Open a ride to start, reassign or cancel it">
        <Table
          headers={['Ride ID', 'Passenger', 'Driver', 'Route', 'Action']}
          empty="No rides are waiting to start."
          rows={assigned.map(r => (
            <tr key={r.id}>
              <td className="ride-id">{r.id}</td>
              <td><PersonCell name={r.passenger} role="passenger" /></td>
              <td><PersonCell name={r.driver} role="driver" /></td>
              <td>{r.pickup} → {r.drop}</td>
              <td><ViewButton onClick={() => openRide(r.id)}>Manage</ViewButton></td>
            </tr>
          ))}
        />
      </Panel>
    </>
  );
}
