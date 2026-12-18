import './SchedulingShared.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, Filter, Table } from './OpsShared';
import { formatTime, scheduledState, until } from './opsLogic';
import { rupees } from './opsLogic';

const eligible = (drivers, vehicle) => drivers.filter(d => d.status === 'Approved' && d.vehicle === vehicle);

export default function SchedulingShared({ data, now }) {
  const { scheduled, setScheduled, shared, setShared, drivers, log } = data;
  const [tab, setTab] = useState('Scheduled');
  const [state, setState] = useState('All');
  const [showRiskOnly, setShowRiskOnly] = useState(false);

  const rows = scheduled.map(s => ({ ...s, state: scheduledState(s, now) }));

const shown = rows
  .filter(s =>
    showRiskOnly
      ? ['At risk', 'Overdue'].includes(s.state)
      : state === 'All' || s.state === state
  )
  .sort((a, b) => a.at - b.at);

  const hour = 60 * 60000;
  const nextHour = rows.filter(s => s.status === 'Scheduled' && s.at >= now && s.at - now < hour);

 
const assign = (s, driverId) => {
  const driver = drivers.find(d => d.id === driverId);

  if (driverId && !driver) return;

  if (driver && (
    driver.status !== 'Approved' ||
    driver.vehicle !== s.vehicle
  )) {
    window.alert('Driver is not eligible for this vehicle.');
    return;
  }

  if (driver) {
    const alreadyAssigned = scheduled.some(
      booking =>
        booking.id !== s.id &&
        booking.status === 'Scheduled' &&
        booking.driverId === driver.id &&
        Math.abs(booking.at - s.at) < 60 * 60 * 1000
    );

    if (alreadyAssigned) {
      window.alert(
        'This driver already has a booking within one hour of this pickup.'
      );
      return;
    }
  }

  setScheduled(previous =>
    previous.map(booking =>
      booking.id === s.id
        ? {
            ...booking,
            driver: driver?.name || '',
            driverId: driver?.id || '',
            driverAcceptance: driver ? 'Pending' : 'Not Assigned'
          }
        : booking
    )
  );

  log(
    driver
      ? `${s.id}: ${driver.name} assigned (acceptance pending — demo)`
      : `${s.id}: driver removed`
  );
};

  const cancel = s => {
    if (!window.confirm(`Cancel scheduled ride ${s.id} for ${s.passenger}?`)) return;
    setScheduled(previous => previous.map(x => (x.id === s.id ? { ...x, status: 'Cancelled' } : x)));
    log(`${s.id}: scheduled ride cancelled`);
  };
  const assignShared = (s, driverId) => {
    const driver = drivers.find(d => d.id === driverId);
    if (!driver) return;
    setShared(previous => previous.map(x => (x.id === s.id ? {
  ...x,
  driver: driver.name,
  driverId: driver.id,
  driverAcceptance: 'Pending',
  status: x.status === 'Needs driver' ? 'Filling seats' : x.status
}: x)));
    log(`${s.id}: ${driver.name} assigned to shared ride`);
  };

  const used = s => s.passengers.reduce((t, p) => t + p.seats, 0);

  return (
    <>
      <PageTitle title="Scheduling & Shared Rides" text="Make sure booked and pooled rides have a driver before they start." />
      <Stats items={[
        { label: 'Scheduled Rides', value: rows.filter(s => s.status === 'Scheduled').length, onClick: () => { setTab('Scheduled'); setState('All'); } },
        { label: 'Starting in 1 Hour', value: nextHour.length, tone: nextHour.length ? 'warn' : '' },
        { label: 'No Driver Yet', value: rows.filter(s => s.status === 'Scheduled' && !s.driver).length, onClick: () => { setTab('Scheduled'); setState('At risk'); } },
     { label: 'At Risk / Overdue', value: rows.filter(s => ['At risk', 'Overdue'].includes(s.state)).length, tone: 'bad', onClick: () => { setTab('Scheduled'); setState('All'); setShowRiskOnly(true); } },
        { label: 'Shared Rides', value: shared.length, onClick: () => setTab('Shared') },
        { label: 'Shared Seats Used', value: `${shared.reduce((t, s) => t + used(s), 0)} / ${shared.reduce((t, s) => t + s.seats, 0)}` }
      ]} />

      <div className="om-tabs" role="tablist">
        {['Scheduled', 'Shared'].map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} className={`om-tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>{t === 'Scheduled' ? 'Scheduled Bookings' : 'Shared Rides'}</button>)}
      </div>

      {tab === 'Scheduled' ? (
        <Panel title="Scheduled Bookings" text="An unassigned booking becomes At risk one hour before pickup">
          <div className="driver-toolbar"><Filter
  label="Statuses"
  value={showRiskOnly ? 'At Risk / Overdue' : state}
  onChange={value => {
    setShowRiskOnly(value === 'At Risk / Overdue');
    setState(value === 'At Risk / Overdue' ? 'All' : value);
  }}
  options={['Scheduled', 'At risk', 'Overdue', 'At Risk / Overdue', 'Cancelled']}
/></div>
          <Table
          headers={['Booking', 'Passenger', 'Route', 'Vehicle', 'Fare', 'Pickup Time', 'Driver', 'Acceptance', 'Status', 'Action']}
            empty="No scheduled bookings match this filter."
            rows={shown.map(s => (
              <tr key={s.id}>
                <td className="ride-id">{s.id}</td><td>{s.passenger}<br /><small>{s.phone}</small></td><td>{s.pickup} → {s.drop}</td><td>{s.vehicle}</td><td>{rupees(s.fare)}</td>
                <td>{formatTime(s.at)}<br /><small>{until(s.at, now)}</small></td>
                <td>
                  {s.status === 'Scheduled' ? (
                    <select className="chart-select" aria-label={`Driver for ${s.id}`} value={s.driverId} onChange={e => assign(s, e.target.value)}>
                      <option value="">Not assigned</option>
                      {eligible(drivers, s.vehicle).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  ) : (s.driver || '—')}
                </td>

<td>
  <span className={`yr-schedule-acceptance ${
    s.driverAcceptance === 'Accepted' ? 'accepted' : 'pending'
  }`}>
    {s.driver
      ? (s.driverAcceptance || 'Not Confirmed')
      : 'Not Assigned'}
  </span>
</td>

                <td><Badge value={s.state} /></td>
                <td>{s.status === 'Scheduled' && <button type="button" className="driver-action block-action" onClick={() => cancel(s)}>Cancel</button>}</td>
              </tr>
            ))}
          />
        </Panel>
      ) : (
        <Panel title="Shared Rides" text="Pooled trips with more than one passenger">
          <div className="om-cards">
            {shared.map(s => {
              const percent = Math.round((used(s) / s.seats) * 100);
              return (
                <div key={s.id} className={`om-card ${s.status === 'Needs driver' ? 'bad' : ''}`}>
                  <div className="ops-row" style={{ justifyContent: 'space-between' }}><h4>{s.id} · {s.vehicle}</h4><Badge value={s.status} /></div>
                  <strong>{s.route}</strong>
                <small>
  Driver: {s.driver || 'Not assigned'} ·
  Acceptance: {s.driver ? (s.driverAcceptance || 'Not Confirmed') : 'Not Assigned'} ·
  Route overlap {s.overlap}%
</small>
                  <div className={`om-bar ${percent >= 100 ? '' : 'warn'}`} aria-label={`Seats used ${percent} percent`}><i style={{ width: `${percent}%` }} /></div>
               
<div className="yr-shared-seat-summary">
  <span>
    <strong>{used(s)}</strong> Seats Booked
  </span>

  <span>
    <strong>{Math.max(0, s.seats - used(s))}</strong> Seats Available
  </span>

  <span>
    <strong>{s.seats}</strong> Total Seats
  </span>
</div>

                  <ul className="ops-list">{s.passengers.map(p => <li key={p.name}><span className="ops-grow">{p.name}<small>{p.pickup} → {p.drop}</small></span><small>{p.seats} seat{p.seats > 1 ? 's' : ''}</small></li>)}</ul>
                  {!s.driver && (
                    <select className="chart-select" aria-label={`Driver for ${s.id}`} value="" onChange={e => assignShared(s, e.target.value)}>
                      <option value="">Assign a driver</option>
                      {eligible(drivers, s.vehicle).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      )}
    </>
  );
}
