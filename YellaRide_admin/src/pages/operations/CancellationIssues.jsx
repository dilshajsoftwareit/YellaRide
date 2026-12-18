import './CancellationIssues.css';
import { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { PageTitle, Stats, Panel, Badge, SearchBox, Filter, Table, ViewButton, PersonCell } from './OpsShared';
import { downloadCsv, rideTime, rupees } from './opsLogic';

const BY = ['Passenger', 'Driver', 'System', 'Operations', 'Not recorded'];

export default function CancellationIssues({ data, openRide }) {
  const { rideRecords } = data;
  const [search, setSearch] = useState('');
  const [by, setBy] = useState('All');
  const cancelled = rideRecords.filter(r => r.status === 'Cancelled').map(r => ({ ...r, by: r.cancelledBy || 'Not recorded' }));
  const term = search.trim().toLowerCase();
  const shown = cancelled
    .filter(r => (by === 'All' || r.by === by) && [r.id, r.passenger, r.driver, r.cancellationReason].some(v => String(v || '').toLowerCase().includes(term)))
    .sort((a, b) => rideTime(b) - rideTime(a));
  const rate = rideRecords.length ? ((cancelled.length / rideRecords.length) * 100).toFixed(1) : 0;

  const group = key => Object.entries(cancelled.reduce((t, r) => {
    const k = key(r);
    t[k] = (t[k] || 0) + 1;
    return t;
  }, {})).map(([name, count]) => ({ name, count }));

  const repeats = [
    ...group(r => r.passenger).filter(x => x.count > 1).map(x => ({ ...x, who: 'Passenger' })),
    ...group(r => r.driver || 'Not Assigned').filter(x => x.count > 1 && x.name !== 'Not Assigned').map(x => ({ ...x, who: 'Driver' }))
  ];
  const trend = group(r => r.date).sort((a, b) => new Date(a.name) - new Date(b.name));

  return (
    <>
      <PageTitle title="Cancellation Management" text="Investigate who cancelled, why and how late. Ride problems are tracked in Incident Management.">
        <button type="button" className="driver-action approve-action" disabled={!shown.length}
          onClick={() => downloadCsv('cancellations', shown.map(r => ({ 'Ride ID': r.id, Date: r.date, Passenger: r.passenger, Driver: r.driver, 'Cancelled by': r.by, Reason: r.cancellationReason || '', Fee: r.cancellationFee || 0 })))}>
          Export CSV
        </button>
      </PageTitle>

      <Stats items={[
        { label: 'Cancelled Rides', value: cancelled.length, tone: cancelled.length ? 'bad' : '' },
        { label: 'Cancellation Rate', value: `${rate}%` },
        ...BY.slice(0, 4).map(name => ({ label: `By ${name}`, value: cancelled.filter(r => r.by === name).length, onClick: () => setBy(name) }))
      ]} />

      <Panel title="Cancellation Trend" text="Cancelled rides by date">
        <div style={{ height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9edf3" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={30} />
              <Tooltip cursor={false} labelFormatter={() => ""} />
              <Bar dataKey="count" name="Cancelled" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      {repeats.length > 0 && (
        <Panel title="Repeated Cancellations" text="Passengers or drivers with more than one cancelled ride">
          <ul className="ops-list">{repeats.map(x => <li key={`${x.who}-${x.name}`}><Badge value="Medium" /><span className="ops-grow">{x.who}: <strong>{x.name}</strong></span><span>{x.count} cancellations</span></li>)}</ul>
        </Panel>
      )}

      <Panel title="Cancelled Rides">
        <div className="driver-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Search ride, passenger, driver or reason" />
          <Filter label="Cancelled by" value={by} onChange={setBy} options={BY} />
        </div>
        <Table
          headers={['Ride ID', 'Date', 'Passenger', 'Driver', 'Cancelled By', 'Reason', 'After Assignment', 'Fee', 'Action']}
          empty="No cancelled rides match these filters."
          rows={shown.map(r => (
            <tr key={r.id}>
              <td className="ride-id">{r.id}</td>
              <td>{r.date}</td>
              <td><PersonCell name={r.passenger} role="passenger" /></td>
              <td><PersonCell name={r.driver} role="driver" /></td>
              <td>{r.by}</td>
              <td>{r.cancellationReason || 'Not recorded'}</td><td>{r.driver && r.driver !== 'Not Assigned' ? 'Yes' : 'No'}</td><td>{rupees(r.cancellationFee)}</td>
              <td><ViewButton onClick={() => openRide(r.id)}>Investigate</ViewButton></td>
            </tr>
          ))}
        />
      </Panel>
    </>
  );
}
