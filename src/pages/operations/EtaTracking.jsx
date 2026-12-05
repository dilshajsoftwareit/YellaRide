import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, SearchBox, Filter, Table, ViewButton } from './OpsShared';
import { rideTime, duration, rupees } from './opsLogic';
import { plannedMinutes } from './opsLogic';

// Compares how long each open trip should take with how long it has been running.
// BACKEND: replace plannedMinutes() with the routing engine's ETA (GET /api/rides/:id/eta).
function etaOf(ride, now) {
  const planned = plannedMinutes(ride);
  const elapsed = Math.max(0, Math.round((now - rideTime(ride)) / 60000));
  const left = planned - elapsed;
  const state = left < 0 ? 'Delayed' : left <= 3 ? 'Arriving soon' : 'On time';
  return { planned, elapsed, left, state, percent: Math.min(100, Math.round((elapsed / planned) * 100)) };
}

export default function EtaTracking({ data, now, openRide }) {
  const [search, setSearch] = useState('');
  const [state, setState] = useState('All');
  const term = search.trim().toLowerCase();

  const rows = data.rideRecords
    .filter(r => r.status === 'Ongoing')
    .map(r => ({ ride: r, eta: etaOf(r, now) }))
    .filter(({ ride, eta }) =>
      (state === 'All' || eta.state === state) &&
      [ride.id, ride.passenger, ride.driver, ride.pickup, ride.drop].some(v => String(v).toLowerCase().includes(term)))
    .sort((a, b) => a.eta.left - b.eta.left);

  const all = data.rideRecords.filter(r => r.status === 'Ongoing').map(r => etaOf(r, now));
  const count = name => all.filter(e => e.state === name).length;
  const avg = all.length ? Math.round(all.reduce((t, e) => t + e.planned, 0) / all.length) : 0;

  return (
    <>
      <PageTitle title="Route & ETA Monitoring" text="Compare the planned trip time with the time each ride has already taken.">
        <span className="ops-live"><i />Updated {new Date(now).toLocaleTimeString('en-IN')}</span>
      </PageTitle>

      <Stats items={[
        { label: 'Rides on the road', value: all.length },
        { label: 'On time', value: count('On time'), tone: 'good' },
        { label: 'Arriving soon', value: count('Arriving soon') },
        { label: 'Delayed', value: count('Delayed'), tone: count('Delayed') ? 'bad' : '' },
        { label: 'Average planned trip', value: `${avg} min` }
      ]} />

      <div className="driver-toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Search ride, driver, passenger or area" />
        <Filter label="ETA status" value={state} onChange={setState} options={['On time', 'Arriving soon', 'Delayed']} />
      </div>

      <Panel title={`Open trips (${rows.length})`} text="Sorted by the least time left. Delayed trips are listed first.">
        <Table
          headers={['Ride', 'Route', 'Driver', 'Planned', 'Taken', 'Time left', 'Progress', 'Status', 'Fare', 'Action']}
          empty="No ongoing rides match these filters."
          rows={rows.map(({ ride, eta }) => (
            <tr key={ride.id}>
              <td><strong>{ride.id}</strong><br /><small>{ride.passenger}</small></td>
              <td>{ride.pickup} → {ride.drop}</td>
              <td>{ride.driver}<br /><small>{ride.vehicle}</small></td>
              <td>{eta.planned} min</td>
              <td>{duration(eta.elapsed * 60000)}</td>
              <td style={{ fontWeight: 700, color: eta.left < 0 ? '#dc2626' : '#0f172a' }}>
                {eta.left < 0 ? `${-eta.left} min late` : `${eta.left} min`}
              </td>
              <td style={{ minWidth: 120 }}>
                <div style={{ height: 8, background: '#e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ width: `${eta.percent}%`, height: '100%', background: eta.state === 'Delayed' ? '#dc2626' : eta.state === 'Arriving soon' ? '#f59e0b' : '#16a34a' }} />
                </div>
              </td>
              <td><Badge value={eta.state} /></td>
              <td>{rupees(ride.fare)}</td>
              <td><ViewButton onClick={() => openRide(ride.id)}>Details</ViewButton></td>
            </tr>
          ))}
        />
      </Panel>
    </>
  );
}
