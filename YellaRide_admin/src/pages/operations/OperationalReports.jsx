import './OperationalReports.css';
import { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { PageTitle, Stats, Panel, Table } from './OpsShared';
import { downloadCsv, rideTime, rupees } from './opsLogic';

const GROUPS = { Date: r => r.date, 'Pickup Area': r => r.pickup, Vehicle: r => r.vehicle, Driver: r => r.driver || 'Not Assigned' };

const toInputDate = t => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function OperationalReports({ data }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [groupBy, setGroupBy] = useState('Date');

  const rides = data.rideRecords.filter(r => {
    const day = toInputDate(rideTime(r));
    return (!from || day >= from) && (!to || day <= to);
  });

  const rows = Object.values(rides.reduce((all, r) => {
    const name = GROUPS[groupBy](r);
    const row = all[name] || (all[name] = { name, requested: 0, completed: 0, cancelled: 0, open: 0, revenue: 0 });
    row.requested += 1;
    if (r.status === 'Completed') { row.completed += 1; row.revenue += Number(r.fare || 0); }
    else if (r.status === 'Cancelled') row.cancelled += 1;
    else row.open += 1;
    return all;
  }, {})).sort((a, b) => (groupBy === 'Date' ? new Date(a.name) - new Date(b.name) : b.requested - a.requested));

  const sum = key => rows.reduce((t, r) => t + r[key], 0);

  return (
    <>
      <PageTitle title="Operational Reports & Analytics" text="Ride performance by date, area, vehicle or driver.">
        <button type="button" className="driver-action approve-action" disabled={!rows.length}
          onClick={() => downloadCsv(`report-by-${groupBy.toLowerCase().replace(' ', '-')}`, rows.map(r => ({ [groupBy]: r.name, Requested: r.requested, Completed: r.completed, Cancelled: r.cancelled, Open: r.open, 'Revenue (INR)': r.revenue })))}>
          Export PDF
        </button>
        <button type="button" className="driver-action view-action" onClick={() => window.print()}>Print / Save PDF</button>
      </PageTitle>

      <div className="driver-toolbar">
        <label className="ops-row">From <input type="date" className="ops-input" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="ops-row">To <input type="date" className="ops-input" value={to} onChange={e => setTo(e.target.value)} /></label>
        <label className="ops-row">Group by
          <select className="chart-select" value={groupBy} onChange={e => setGroupBy(e.target.value)}>
            {Object.keys(GROUPS).map(g => <option key={g}>{g}</option>)}
          </select>
        </label>
      </div>

      <Stats items={[
        { label: 'Requests', value: sum('requested') },
        { label: 'Completed', value: sum('completed') },
        { label: 'Cancelled', value: sum('cancelled') },
        { label: 'Completion Rate', value: sum('requested') ? `${((sum('completed') / sum('requested')) * 100).toFixed(1)}%` : '0%' },
        { label: 'Revenue', value: rupees(sum('revenue')) }
      ]} />

      <Panel title={`Rides by ${groupBy}`}>
        <div style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9edf3" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={30} />
              <Tooltip cursor={false} labelFormatter={() => ""} /><Legend />
              <Bar dataKey="completed" name="Completed" stackId="a" fill="#2563eb" maxBarSize={42} />
              <Bar dataKey="cancelled" name="Cancelled" stackId="a" fill="#ef4444" maxBarSize={42} />
              <Bar dataKey="open" name="Open" stackId="a" fill="#f59e0b" maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title="Report Table">
        <Table
          headers={[groupBy, 'Requested', 'Completed', 'Cancelled', 'Open', 'Revenue']}
          empty="No rides in this date range."
          rows={rows.map(r => (
            <tr key={r.name}><td>{r.name}</td><td>{r.requested}</td><td>{r.completed}</td><td>{r.cancelled}</td><td>{r.open}</td><td>{rupees(r.revenue)}</td></tr>
          ))}
        />
      </Panel>
    </>
  );
}
