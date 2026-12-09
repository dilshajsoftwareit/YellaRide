// src/pages/admin/PaymentsEarnings.jsx
// Built from the same ride records as the other pages, using the city plans set in Pricing & Configuration.
import { useMemo, useState } from 'react';
import { Search, Download } from 'lucide-react';
import { load } from '../../pricing/store';

const money = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const round2 = (n) => Math.round(n * 100) / 100;

export default function PaymentsEarnings({ rideRecords }) {
  // If App.jsx does not pass the ride data, show a clear message instead of crashing
  const notConnected = rideRecords === undefined;
  const records = useMemo(() => rideRecords ?? [], [rideRecords]);

  const [cities] = useState(() => load().cities);
  const [cityFilter, setCityFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');
  const [selected, setSelected] = useState(null);

// Demo-only payment reporting.
// Ride completion does not prove that payment was received.
// Real payment status must come from the payment gateway/backend.
  const transactions = useMemo(
    () =>
      records
        .filter((r) => r.status === 'Completed' || r.status === 'Ongoing')
        .sort((a, b) => (b.requestedAt || 0) - (a.requestedAt || 0))
        .map((r) => {
          const amount = Number(r.fare) || 0;
          // Ride records have no city yet, so they are treated as Visakhapatnam
          const city = r.city || 'Visakhapatnam';
          const plan = cities[city]?.plan ?? { model: 'commission', value: 15 };
          const rate = plan.model === 'commission' ? plan.value : 0;
          const commission = round2((amount * rate) / 100);
          return {
            id: `TXN-${String(r.id).replace('YR-', '')}`,
            rideId: r.id,
            passenger: r.passenger,
            driver: r.driver,
            city,
            vehicle: r.vehicle,
            plan: plan.model === 'pass' ? `₹${plan.value}/day pass` : `${rate}% commission`,
            passFee: plan.model === 'pass' ? plan.value : 0,
            amount,
            commission,
            driverEarning: round2(amount - commission),
            method: r.payment,

            status:
              ['Completed', 'Success', 'Paid'].includes(r.paymentStatus)
                ? 'Completed'
                : ['Failed', 'Declined'].includes(r.paymentStatus)
                  ? 'Failed'
                  : 'Pending',

            date: r.date
          };
        }),
    [records, cities]
  );

  const noCharge = records.filter((r) => r.status === 'Cancelled' || r.status === 'Pending').length;

  const visible = transactions.filter((t) => {
    const q = search.trim().toLowerCase();
    const matches =
      !q ||
      [t.id, t.rideId, t.passenger, t.driver].some((v) => String(v).toLowerCase().includes(q));
    return (
      matches &&
      (cityFilter === 'All' || t.city === cityFilter) &&
      (dateFilter === 'All' || t.date === dateFilter) &&
      (statusFilter === 'All' || t.status === statusFilter) &&
      (methodFilter === 'All' || t.method === methodFilter)
    );
  });

  const sum = (list, key) => round2(list.reduce((total, t) => total + t[key], 0));
  const paid = visible.filter((t) => t.status === 'Completed');
  const unpaid = visible.filter((t) => t.status === 'Pending');
  const failed = visible.filter((t) => t.status === 'Failed');
  // One pass fee per driver per day with at least one completed ride
  const passDays = new Map(paid.filter((t) => t.passFee).map((t) => [`${t.driver}|${t.date}|${t.city}`, t.passFee]));
  const passFees = [...passDays.values()].reduce((total, fee) => total + fee, 0);
  // Online: platform owes the driver. Cash: driver owes the platform the commission.
  const online = sum(paid.filter((t) => t.method !== 'Cash'), 'driverEarning');
  const cashDue = sum(paid.filter((t) => t.method === 'Cash'), 'commission');
  const netPayout = round2(online - cashDue);
  const cityOptions = [...new Set(transactions.map((t) => t.city))];
  const dateOptions = [...new Set(transactions.map((t) => t.date))];
  const methods = [...new Set(transactions.map((t) => t.method))];

  function exportCsv() {
    const head = 'Transaction,Date,Ride,City,Vehicle,Passenger,Driver,Amount,Plan,Commission,Driver earnings,Method,Status\n';
    const body = visible
      .map((t) =>
        [t.id, t.date, t.rideId, t.city, t.vehicle, t.passenger, t.driver, t.amount, t.plan, t.commission, t.driverEarning, t.method, t.status]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const url = URL.createObjectURL(new Blob([head + body], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="drivers-page">

      <div className="welcome-row">
        <div>
          <h2>Payments &amp; Earnings</h2>
          <p>Ride payments, platform revenue and driver earnings, based on each city&apos;s plan.</p>
        </div>
        <div className="date-chip">Sample data · Not live payments</div>
      </div>

      {notConnected && (
        <p className="pm-notice error" role="alert">
          Ride data is not connected. Replace src/App.jsx with the latest version, so this page can
          read the ride records.
        </p>
      )}

      <div className="stats-grid driver-stats" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        <div className="stat-card kpi-teal">
          <span className="stat-title">Total fares</span>
          <h2>{money(sum(paid, 'amount'))}</h2>
<span className="stat-note">{paid.length} payments marked completed (demo)</span>
        </div>
        <div className="stat-card kpi-teal">
          <span className="stat-title">Platform commission</span>
          <h2>{money(sum(paid, 'commission'))}</h2>
          <span className="stat-note">From commission-plan cities</span>
        </div>
        <div className="stat-card kpi-teal">
          <span className="stat-title">Driver earnings</span>
          <h2>{money(sum(paid, 'driverEarning'))}</h2>
          <span className="stat-note">After commission</span>
        </div>
        <div className="stat-card kpi-orange">
          <span className="stat-title">Payments pending</span>
          <h2>{money(sum(unpaid, 'amount'))}</h2>
<span className="stat-note">{unpaid.length} payments awaiting confirmation</span>
        </div>

<div className="stat-card kpi-red">
  <span className="stat-title">Failed Payments</span>
  <h2>{money(sum(failed, 'amount'))}</h2>
  <span className="stat-note">
    {failed.length} failed payment records
  </span>
</div>

        <div className="stat-card kpi-teal">
<span className="stat-title">Estimated Platform Revenue</span>
          <h2>{money(round2(sum(paid, 'commission') + passFees))}</h2>
<span className="stat-note">
  Paid-ride commission + estimated pass fees
</span>
        </div>
        <div className="stat-card kpi-orange">
          <span className="stat-title">Pass fees due</span>
          <h2>{money(passFees)}</h2>
          <span className="stat-note">{passDays.size} driver pass days</span>
        </div>
        <div className="stat-card kpi-teal">
<span className="stat-title">Estimated Net Driver Payout</span>
          <h2>{money(netPayout)}</h2>
          <span className="stat-note">Online {money(online)} − cash commission {money(cashDue)}</span>
        </div>
      </div>

      <section className="panel drivers-panel">
        <div className="panel-heading drivers-heading">
          <div>
            <h3>Transaction history</h3>
            <p>Built from the ride records. {noCharge} cancelled or unassigned rides have no charge.</p>
          </div>
          <button className="driver-action" onClick={exportCsv}>
            <Download size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Export CSV
          </button>
        </div>

        <div className="driver-toolbar">
          <div className="search-box driver-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search transaction, ride, passenger or driver..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="pm-filters">
            <select className="chart-select" value={dateFilter} aria-label="Filter by date"
              onChange={(e) => setDateFilter(e.target.value)}>
              <option value="All">All dates</option>
              {dateOptions.map((d) => <option key={d}>{d}</option>)}
            </select>

            <select className="chart-select" value={cityFilter} aria-label="Filter by city"
              onChange={(e) => setCityFilter(e.target.value)}>
              <option value="All">All cities</option>
              {cityOptions.map((c) => <option key={c}>{c}</option>)}
            </select>

            <select className="chart-select" value={statusFilter} aria-label="Filter by status"
              onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All statuses</option>
              <option value="Completed">Completed</option>
<option value="Pending">Pending</option>
<option value="Failed">Failed</option>
            </select>

            <select className="chart-select" value={methodFilter} aria-label="Filter by payment method"
              onChange={(e) => setMethodFilter(e.target.value)}>
              <option value="All">All methods</option>
              {methods.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Transaction</th>
                <th>Date</th>
                <th>Ride</th>
                <th>City</th>
                <th>Vehicle</th>
                <th>Passenger</th>
                <th>Driver</th>
                <th>Amount</th>
                <th>Commission</th>
                <th>Driver earns</th>
                <th>Method</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((t) => (
                <tr key={t.id}>
                  <td className="ride-id">{t.id}</td>
                  <td>{t.date}</td>
                  <td>{t.rideId}</td>
                  <td>{t.city}</td>
                  <td>{t.vehicle}</td>
                  <td>{t.passenger}</td>
                  <td>{t.driver}</td>
                  <td className="fare-cell">{money(t.amount)}</td>
                  <td>{money(t.commission)}</td>
                  <td>{money(t.driverEarning)}</td>
                  <td>{t.method}</td>
                  <td><span className={`status-badge ${t.status.toLowerCase()}`}>{t.status}</span></td>
                  <td><button className="driver-action" onClick={() => setSelected(t)}>View</button></td>
                </tr>
              ))}

              {visible.length === 0 && (
                <tr><td colSpan="13" className="empty-drivers">No transactions found.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="driver-table-footer">
          Showing {visible.length} of {transactions.length} transactions. Commission uses today&apos;s plan;
          a real system keeps the rate that applied when each ride was paid.
        </div>
      </section>

      {selected && (
        <div className="driver-profile-overlay" onClick={() => setSelected(null)}>
          <div className="driver-profile-modal pm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="driver-profile-header">
              <div>
                <h2>Transaction details</h2>
                <p>{selected.id}</p>
              </div>
              <button className="driver-profile-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
            </div>

            <div className="driver-profile-grid">
              {[
                ['Ride', selected.rideId],
                ['Date', selected.date],
                ['City', selected.city],
                ['Vehicle', selected.vehicle],
                ['Driver plan', selected.plan],
                ['Passenger', selected.passenger],
                ['Driver', selected.driver],
                ['Payment method', selected.method],
                ['Status', selected.status],
                ['Total amount', money(selected.amount)],
                ['Platform commission', money(selected.commission)],
                ['Driver earnings', money(selected.driverEarning)]
              ].map(([label, value]) => (
                <div key={label}>
                  <label>{label}</label>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>

            {selected.method === 'Cash' && selected.commission > 0 && (
              <p className="pm-empty" style={{ marginTop: 16 }}>
                Paid in cash. The driver collected the full fare, so the commission is collected from the driver later.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}