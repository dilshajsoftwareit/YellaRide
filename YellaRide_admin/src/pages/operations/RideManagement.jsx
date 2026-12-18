import './RideManagement.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, SearchBox, Filter, Table, ViewButton, PersonCell, VehicleBadge } from './OpsShared';
import { downloadCsv, rideTime, rupees } from './opsLogic';

export default function RideManagement({ data, openRide }) {
  const { rideRecords, rideHistory } = data;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [vehicle, setVehicle] = useState('All');
  const [payment, setPayment] = useState('All');
  const term = search.trim().toLowerCase();
  const count = s => rideRecords.filter(r => r.status === s).length;

  const rides = rideRecords
    .filter(r =>
      (status === 'All' || r.status === status) &&
      (vehicle === 'All' || r.vehicle === vehicle) &&
      (payment === 'All' || r.payment === payment) &&
      [r.id, r.passenger, r.passengerPhone, r.driver, r.pickup, r.drop].some(v => String(v || '').toLowerCase().includes(term)))
    .sort((a, b) => rideTime(b) - rideTime(a));

  const revenue = rideRecords.filter(r => r.status === 'Completed').reduce((t, r) => t + Number(r.fare || 0), 0);
  const recent = Object.entries(rideHistory || {})
    .flatMap(([rideId, items]) => items.map(item => ({ rideId, ...item })))
    .sort((a, b) => (b.at || 0) - (a.at || 0))
    .slice(0, 15);

  return (
    <>
      <PageTitle title="Ride Management" text="Search, investigate and manage every ride record.">
        <button type="button" className="driver-action approve-action" disabled={!rides.length}
          onClick={() => downloadCsv('rides', rides.map(r => ({ 'Ride ID': r.id, Date: r.date, Time: r.time, Passenger: r.passenger, Driver: r.driver, Pickup: r.pickup, Drop: r.drop, Vehicle: r.vehicle, Fare: r.fare, Payment: r.payment, Status: r.status })))}>
          Export CSV
        </button>
      </PageTitle>

      <Stats items={[
        { label: 'Total Rides', value: rideRecords.length },
        { label: 'Pending', value: count('Pending') },
        { label: 'Ongoing', value: count('Ongoing') },
        { label: 'Completed', value: count('Completed') },
        { label: 'Cancelled', value: count('Cancelled') },
        { label: 'Completed Revenue', value: rupees(revenue) }
      ]} />

      <Panel title="All Rides" text="Click View for details, driver assignment, status and cancellation">
        <div className="driver-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Search ride, passenger, phone, driver or location" />
          <Filter label="Statuses" value={status} onChange={setStatus} options={['Pending', 'Ongoing', 'Completed', 'Cancelled']} />
          <Filter label="Vehicles" value={vehicle} onChange={setVehicle} options={['Bike', 'Auto', 'Car']} />
          <Filter label="Payments" value={payment} onChange={setPayment} options={['UPI', 'Cash', 'Card']} />
        </div>
        <Table
          headers={['Ride ID', 'Booked', 'Passenger', 'Driver', 'Route', 'Vehicle', 'Fare', 'Payment', 'Status', 'Action']}
          empty="No rides match these filters."
          rows={rides.map(r => (
            <tr key={r.id}>
              <td className="ride-id">{r.id}</td>
              <td>{r.date}<br /><small>{r.time}</small></td>
              <td><PersonCell name={r.passenger} role="passenger" /></td>
              <td><PersonCell name={r.driver} role="driver" /></td>
              <td>{r.pickup} → {r.drop}</td>
              <td><VehicleBadge type={r.vehicle} /></td>
              <td className="fare-cell">{rupees(r.fare)}</td><td>{r.payment}</td>
              <td><Badge value={r.status} /></td>
              <td><ViewButton onClick={() => openRide(r.id)} /></td>
            </tr>
          ))}
        />
      </Panel>

      <Panel title="Recent Ride Actions" text="Latest 15 actions. Saved in this browser.">
        <Table
          headers={['Time', 'Ride', 'Action']}
          empty="No ride actions recorded yet."
          rows={recent.map((item, i) => (
            <tr key={`${item.rideId}-${i}`}>
              <td>{item.date}</td>
              <td><ViewButton onClick={() => openRide(item.rideId)}>{item.rideId}</ViewButton></td>
              <td>{item.action}</td>
            </tr>
          ))}
        />
      </Panel>
    </>
  );
}
