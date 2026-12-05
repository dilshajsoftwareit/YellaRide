import { useState } from 'react';
import { PageTitle, Panel, Badge, RideMap, SearchBox, Filter, ViewButton } from './OpsShared';
import { OPEN, rideTime, duration, rupees } from './opsLogic';

export default function LiveRides({ data, now, openRide }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [vehicle, setVehicle] = useState('All');
  const [selectedId, setSelectedId] = useState(null);
  const term = search.trim().toLowerCase();

  const rides = data.rideRecords.filter(r =>
    OPEN(r) &&
    (status === 'All' || r.status === status) &&
    (vehicle === 'All' || r.vehicle === vehicle) &&
    [r.id, r.passenger, r.driver, r.pickup, r.drop].some(v => String(v).toLowerCase().includes(term))
  );

  return (
    <>
      <PageTitle title="Live Ride Monitoring" text="Watch open rides on the map. Click a ride to follow it.">
        <span className="ops-live"><i />Updated {new Date(now).toLocaleTimeString('en-IN')}</span>
      </PageTitle>

      <div className="driver-toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Search ride ID, driver, passenger or area" />
        <Filter label="Statuses" value={status} onChange={setStatus} options={['Pending', 'Ongoing']} />
        <Filter label="Vehicles" value={vehicle} onChange={setVehicle} options={['Bike', 'Auto', 'Car']} />
      </div>

      <div className="ops-grid ops-live-grid">
        <Panel title={`Active Rides (${rides.length})`}>
          {rides.length ? (
            <ul className="ops-list ops-scroll tall">
              {rides.map(r => (
                <li key={r.id} className={selectedId === r.id ? 'selected' : ''}>
                  <button type="button" className="ops-pick" onClick={() => setSelectedId(r.id)}>
                    <strong>{r.id} · {r.driver}</strong>
                    <small>{r.pickup} → {r.drop}</small>
                    <small>{r.passenger} · {rupees(r.fare)} · booked {duration(now - rideTime(r))} ago</small>
                  </button>
                  <div className="ops-end"><Badge value={r.status} /><ViewButton onClick={() => openRide(r.id)}>Details</ViewButton></div>
                </li>
              ))}
            </ul>
          ) : <p className="ops-muted">No open rides match these filters.</p>}
        </Panel>
        <Panel title="Live Map" text={selectedId ? `Following ${selectedId}` : 'All open rides'}
          actions={selectedId && <ViewButton onClick={() => setSelectedId(null)}>Show all</ViewButton>}>
          <RideMap rides={rides} now={now} selectedId={selectedId} onSelect={setSelectedId} height={520} />
        </Panel>
      </div>
    </>
  );
}
