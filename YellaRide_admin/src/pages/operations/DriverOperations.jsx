import './DriverOperations.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, SearchBox, Filter, Table, ViewButton, PersonCell, VehicleBadge } from './OpsShared';
import { availabilityOf, currentRideOf, driverIdOf, areaOf } from './opsLogic';
import { driverDocuments } from '../../data/opsModules';

export default function DriverOperations({ data, openRide, goTo, now }) {
  const { rideRecords, drivers, ops, setDuty, log } = data;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [area, setArea] = useState('All');
  const [historyId, setHistoryId] = useState(null);
  const term = search.trim().toLowerCase();

  const list = drivers.map(driver => ({
    driver,
    availability: availabilityOf(driver, rideRecords, drivers, ops),
    ride: currentRideOf(driver, rideRecords, drivers),
    area: areaOf(driver)
  }));
  const count = s => list.filter(x => x.availability === s).length;
  const shown = list.filter(x =>
    (status === 'All' || x.availability === status) &&
    (area === 'All' || x.area === area) &&
    [x.driver.name, x.driver.id, x.driver.phone].some(v => String(v).toLowerCase().includes(term)));
  const historyDriver = drivers.find(d => d.id === historyId);
  const history = rideRecords.filter(r => driverIdOf(r, drivers) === historyId);

  return (
    <>
      <PageTitle title="Driver Monitoring" text="Monitor driver availability, location and current rides." />
      <Stats items={[
        { label: 'Total Drivers', value: drivers.length, onClick: () => setStatus('All') },
        { label: 'Online', value: count('Available') + count('Busy') },
        { label: 'Available', value: count('Available'), onClick: () => setStatus('Available') },
        { label: 'Busy', value: count('Busy'), onClick: () => setStatus('Busy') },
        { label: 'On Break', value: count('Break'), onClick: () => setStatus('Break') },
        { label: 'Offline', value: count('Offline'), onClick: () => setStatus('Offline') },
        { label: 'Documents Expiring', value: driverDocuments.filter(d => d.expiresAt - now < 30 * 86400000).length, note: 'Within 30 days or expired', tone: 'warn', onClick: () => goTo('Document Expiry') }
      ]} />

      <Panel title="Drivers" text="Account approval and blocking are managed in the Admin panel">
        <div className="driver-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Search by name, ID or phone" />
          <Filter label="Statuses" value={status} onChange={setStatus} options={['Available', 'Busy', 'Break', 'Offline', 'Not Approved', 'Blocked']} />
          <Filter label="Areas" value={area} onChange={setArea} options={[...new Set(list.map(x => x.area))]} />
        </div>
        <Table
          headers={['Driver', 'Phone', 'Vehicle', 'Last Known Area', 'Availability', 'Current Ride', 'Set Status', 'Action']}
          empty="No drivers match these filters."
          rows={shown.map(x => (
            <tr key={x.driver.id}>
              <td><PersonCell name={x.driver.name} subtitle={x.driver.id} role="driver" /></td>
              <td>{x.driver.phone}</td>
              <td><VehicleBadge type={x.driver.vehicle} /></td>
              <td>{x.area}</td>
              <td><Badge value={x.availability} /></td>
              <td>{x.ride ? <ViewButton onClick={() => openRide(x.ride.id)}>{x.ride.id}</ViewButton> : '—'}</td>
              <td>
                <select className="chart-select" aria-label={`Status for ${x.driver.name}`}
                  disabled={x.driver.status !== 'Approved' || Boolean(x.ride) || Boolean(ops.vehicleIssues[x.driver.id])}
                  value={ops.duty[x.driver.id] || 'Available'}
                  onChange={e => {
                    setDuty(previous => ({ ...previous, [x.driver.id]: e.target.value }));
                    log(`${x.driver.name} (${x.driver.id}) set to ${e.target.value}`);
                  }}>
                  <option>Available</option><option>Break</option><option>Offline</option>
                </select>
              </td>
              <td><ViewButton onClick={() => setHistoryId(x.driver.id)}>History</ViewButton></td>
            </tr>
          ))}
        />
      </Panel>

      {historyDriver && (
        <Panel title={`Ride History: ${historyDriver.name}`} actions={<ViewButton onClick={() => setHistoryId(null)}>Close</ViewButton>}>
          <Table
            headers={['Ride ID', 'Date', 'Route', 'Status', 'Action']}
            empty="No rides recorded for this driver."
            rows={history.map(r => (
              <tr key={r.id}>
                <td className="ride-id">{r.id}</td><td>{r.date}, {r.time}</td><td>{r.pickup} → {r.drop}</td>
                <td><Badge value={r.status} /></td><td><ViewButton onClick={() => openRide(r.id)} /></td>
              </tr>
            ))}
          />
        </Panel>
      )}
    </>
  );
}
