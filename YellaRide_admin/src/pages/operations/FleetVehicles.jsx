import './FleetVehicles.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, SearchBox, Filter, Table, ViewButton, PersonCell, VehicleBadge } from './OpsShared';
import { availabilityOf, currentRideOf, vehicleNumberOf, areaOf } from './opsLogic';

export default function FleetVehicles({ data, openRide }) {
  const { rideRecords, drivers, ops, setVehicleIssues, log } = data;
  const [search, setSearch] = useState('');
  const [type, setType] = useState('All');
  const [status, setStatus] = useState('All');
  const [editing, setEditing] = useState(null);
  const [issue, setIssue] = useState('');
  const term = search.trim().toLowerCase();

  const vehicles = drivers.map(driver => {
    const ride = currentRideOf(driver, rideRecords, drivers);
    const availability = availabilityOf(driver, rideRecords, drivers, ops);
    const problem = ops.vehicleIssues[driver.id];
    const state = problem ? 'Under Maintenance' : ride ? 'On Ride' : availability === 'Available' ? 'Available' : 'Inactive';
    return { driver, ride, problem, state, number: vehicleNumberOf(driver) };
  });
  const count = s => vehicles.filter(v => v.state === s).length;
  const shown = vehicles.filter(v =>
    (type === 'All' || v.driver.vehicle === type) && (status === 'All' || v.state === status) &&
    [v.number, v.driver.name, v.driver.id].some(x => x.toLowerCase().includes(term)));

  const save = e => {
    e.preventDefault();
    if (!issue.trim()) return;
    setVehicleIssues(previous => ({ ...previous, [editing.driver.id]: { text: issue.trim(), at: Date.now() } }));
    log(`${editing.driver.name}: vehicle marked unavailable (${issue.trim()})`);
    setEditing(null);
    setIssue('');
  };

  const clear = driverId => {
    setVehicleIssues(previous => {
      const next = { ...previous };
      delete next[driverId];
      return next;
    });
    log(`${drivers.find(d => d.id === driverId)?.name || driverId}: vehicle back in service`);
  };

  return (
    <>
      <PageTitle title="Fleet & Vehicle Operations" text="Monitor vehicle availability and operational problems." />
      <Stats items={[
        { label: 'Total Vehicles', value: vehicles.length, onClick: () => setStatus('All') },
        ...['Available', 'On Ride', 'Under Maintenance', 'Inactive'].map(s => ({ label: s, value: count(s), onClick: () => setStatus(s) }))
      ]} />

      {editing && (
        <Panel title={`Report issue: ${editing.number}`} text="The driver cannot get new rides until the issue is cleared.">
          <form className="ops-row" onSubmit={save}>
            <input className="ops-input ops-grow" autoFocus aria-label="Describe the issue" placeholder="Example: breakdown, puncture, accident" value={issue} onChange={e => setIssue(e.target.value)} />
            <button type="submit" className="driver-action block-action" disabled={!issue.trim()}>Mark unavailable</button>
            <button type="button" className="driver-action" onClick={() => setEditing(null)}>Go back</button>
          </form>
        </Panel>
      )}

      <Panel title="Vehicles" text="Vehicle numbers are sample data. Registration and documents are managed by Admin.">
        <div className="driver-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Search vehicle number or driver" />
          <Filter label="Types" value={type} onChange={setType} options={['Bike', 'Auto', 'Car']} />
          <Filter label="Statuses" value={status} onChange={setStatus} options={['Available', 'On Ride', 'Under Maintenance', 'Inactive']} />
        </div>
        <Table
          headers={['Vehicle Number', 'Type', 'Driver', 'Area', 'Status', 'Current Ride', 'Issue', 'Action']}
          empty="No vehicles match these filters."
          rows={shown.map(v => (
            <tr key={v.driver.id}>
              <td><strong>{v.number}</strong></td>
              <td><VehicleBadge type={v.driver.vehicle} /></td>
              <td><PersonCell name={v.driver.name} subtitle={v.driver.id} role="driver" /></td>
              <td>{areaOf(v.driver)}</td>
              <td><Badge value={v.state} /></td>
              <td>{v.ride ? <ViewButton onClick={() => openRide(v.ride.id)}>{v.ride.id}</ViewButton> : '—'}</td>
              <td>{v.problem?.text || '—'}</td>
              <td>
                {v.problem
                  ? <button type="button" className="driver-action approve-action" onClick={() => clear(v.driver.id)}>Clear issue</button>
                  : <button type="button" className="driver-action block-action" disabled={Boolean(v.ride)} title={v.ride ? 'Reassign or cancel the ride first' : undefined} onClick={() => { setEditing(v); setIssue(''); }}>Report issue</button>}
              </td>
            </tr>
          ))}
        />
      </Panel>
    </>
  );
}
