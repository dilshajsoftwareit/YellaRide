// src/pages/admin/Overview.jsx
import {
  Users,
  Wallet,
  ArrowUpRight,
  Clock,
  CircleCheck,
  CircleX,
  Route,
  Bike,
  FileCheck,
  CalendarClock
} from 'lucide-react';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

import { hasPageAccess } from '../../config/rolePermissions';
import { getOverallStatus } from './kycData';
import { VEHICLE_TYPES, countExpiryAlerts } from './vehicleData';
import { SEED_SOS } from '../../data/opsModules';
import { initialTickets, seedCalls } from '../../data/supportSeed';

const money = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// What the Operations and Support pages saved, or their sample data if not opened yet
const readList = (key, fallback) => {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list : fallback;
  } catch {
    return fallback;
  }
};

export default function Overview({
  user,
  rideRecords,
  drivers,
  passengers,
  kycRecords,
  setActivePage
}) {
  // ---- Everything below is calculated from the shared data, so it matches the other pages ----
  const countRides = (status) => rideRecords.filter((r) => r.status === status).length;
  const completed = countRides('Completed');
  const ongoing = countRides('Ongoing');
  const cancelled = countRides('Cancelled');
  const waiting = countRides('Pending');
  const totalRides = rideRecords.length;
  const pct = (n) => (totalRides ? Math.round((n / totalRides) * 100) : 0);

  const revenue = rideRecords
    .filter((r) => r.status === 'Completed')
    .reduce((sum, r) => sum + Number(r.fare || 0), 0);

  const approvedDrivers = drivers.filter((d) => d.status === 'Approved').length;
  const pendingDrivers = drivers.filter((d) => d.status === 'Pending').length;
  const pendingKyc = kycRecords.filter((k) =>
    ['Pending Review', 'Resubmitted'].includes(getOverallStatus(k))
  ).length;
  const newPassengers = passengers.filter((p) => p.status === 'New').length;

  const expiryAlerts = countExpiryAlerts(kycRecords);

  const openSos = readList('yellaride_ops_sos', SEED_SOS).filter((s) => s.status !== 'Resolved').length;
  const openTickets = readList('yellaride_support_tickets_v2', initialTickets)
    .filter((ticket) => ticket.status !== 'Resolved').length;
  const missedCalls = readList('yellaride_support_calls_v2', seedCalls())
    .filter((call) => call.outcome === 'Missed').length;
  const operations = [
    ['Live rides', ongoing, 'On the road now'],
    ['Open SOS alerts', openSos, 'Not yet resolved'],
    ['Open support tickets', openTickets, 'Open or in progress'],
    ['Missed calls', missedCalls, 'In the call log']
  ];

  const recentRides = [...rideRecords]
    .sort((a, b) => (b.requestedAt || 0) - (a.requestedAt || 0))
    .slice(0, 5);

  // Rides requested on each of the last 7 days
  const weeklyRides = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return {
      day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      rides: rideRecords.filter((r) => new Date(r.requestedAt).toDateString() === d.toDateString()).length
    };
  });

  const today = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const firstName = (user?.name || 'there').split(' ')[0];

  // Things the Admin should act on, each opening the page where it is fixed
  const attention = [
    { label: 'Drivers waiting for approval', count: pendingDrivers, page: 'Drivers', icon: Bike },
    { label: 'KYC documents to review', count: pendingKyc, page: 'Driver KYC', icon: FileCheck },
    { label: 'Drivers with expired or expiring documents', count: expiryAlerts, page: 'Driver KYC', icon: CalendarClock },
    { label: 'New passengers this week', count: newPassengers, page: 'Passengers', icon: Users }
  ];

  const canOpen = (page) => hasPageAccess(user?.role, page);

  return (
    <>
      {/* WELCOME */}
      <div className="welcome-row">
        <div>
          <h2>Welcome back, {firstName} 👋</h2>
          <p>Here&apos;s what&apos;s happening with YellaRide today.</p>
        </div>
        <div className="date-chip">{today}</div>
      </div>

      {/* STATISTICS */}
      <section className="stats-grid">
        <StatCard title="Total Rides" value={totalRides} icon={Route} iconClass="blue"
          note={`${waiting} waiting for a driver`} />
        <StatCard title="Active Drivers" value={approvedDrivers} icon={Bike} iconClass="green"
          note={`${pendingDrivers} pending approval`} />
        <StatCard title="Total Passengers" value={passengers.length} icon={Users} iconClass="orange"
          note={`${newPassengers} new`} />
        <StatCard title="Total fares (completed rides)" value={money(revenue)} icon={Wallet} iconClass="purple"
          note={`${completed} paid rides`} />
      </section>

      {/* NEEDS ATTENTION */}
      <section className="panel ov-attn-panel">
        <div className="panel-heading">
          <div>
            <h3>Needs your attention</h3>
            <p>Open an item to deal with it</p>
          </div>
        </div>

        <div className="ov-attn-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          {attention.map((item) => {
            const Icon = item.icon;
            const clickable = canOpen(item.page);

            return (
              <button
                key={item.label}
                type="button"
                className={`ov-attn ${item.count > 0 ? 'has-items' : ''}`}
                disabled={!clickable}
                onClick={() => setActivePage(item.page)}
              >
                <span className="ov-attn-icon"><Icon size={18} /></span>
                <span className="ov-attn-text">
                  <strong>{item.count}</strong>
                  <span>{item.label}</span>
                </span>
                {clickable && <ArrowUpRight size={16} />}
              </button>
            );
          })}
        </div>
      </section>

      {/* OPERATIONS AND SUPPORT (read only) */}
      <section className="stats-grid driver-stats">
        {operations.map(([title, count, note]) => (
          <div className="stat-card" key={title}>
            <span className="stat-title">{title}</span>
            <h2>{count}</h2>
            <span className="stat-note">{note}</span>
          </div>
        ))}
      </section>

      {/* VEHICLES BY TYPE */}
      <section className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-heading">
          <div>
            <h3>Vehicles</h3>
            <p>Registered drivers by vehicle type</p>
          </div>
        </div>

        <div className="stats-grid driver-stats" style={{ margin: '14px 0 0' }}>
          {VEHICLE_TYPES.map((type) => (
            <div className="stat-card" key={type}>
              <span className="stat-title">{type}</span>
              <h2>{drivers.filter((d) => d.vehicle === type).length}</h2>
              <span className="stat-note">
                {drivers.filter((d) => d.vehicle === type && d.status === 'Approved').length} approved
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* CHART AND RIDE SUMMARY */}
      <section className="middle-grid">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h3>Ride Statistics</h3>
              <p>Rides in the last 7 days</p>
            </div>
          </div>

          <div className="chart-legend">
            <span className="legend-dot"></span>
            Total Rides
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyRides}>
                <defs>
                  <linearGradient id="rideGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0A7C8C" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0A7C8C" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DCEBEE" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="rides" stroke="#0A7C8C" strokeWidth={3} fill="url(#rideGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel summary-panel">
          <div className="panel-heading">
            <div>
              <h3>Ride Summary</h3>
              <p>All rides on record</p>
            </div>
          </div>

          <SummaryRow label="Completed" count={completed} percent={pct(completed)}
            icon={CircleCheck} iconClass="completed" fillClass="completed-fill" textClass="green-text" />
          <SummaryRow label="Ongoing" count={ongoing} percent={pct(ongoing)}
            icon={Route} iconClass="ongoing" fillClass="ongoing-fill" textClass="blue-text" />
          <SummaryRow label="Waiting for driver" count={waiting} percent={pct(waiting)}
            icon={Clock} iconClass="waiting" fillClass="waiting-fill" textClass="gold-text" />
          <SummaryRow label="Cancelled" count={cancelled} percent={pct(cancelled)}
            icon={CircleX} iconClass="cancelled" fillClass="cancelled-fill" textClass="red-text" />

          <div className="summary-footer">
            <span>Total rides</span>
            <strong>{totalRides}</strong>
          </div>
        </div>
      </section>

      {/* RECENT RIDES */}
      <section className="panel rides-panel">
        <div className="panel-heading rides-heading">
          <div>
            <h3>Recent Rides</h3>
            <p>Latest ride transactions</p>
          </div>

          {canOpen('Ride Management') && (
            <button className="view-all" onClick={() => setActivePage('Ride Management')}>
              View All
              <ArrowUpRight size={16} />
            </button>
          )}
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Ride ID</th>
                <th>Passenger</th>
                <th>Driver</th>
                <th>Route</th>
                <th>Fare</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentRides.map((ride) => (
                <tr key={ride.id}>
                  <td className="ride-id">{ride.id}</td>
                  <td>{ride.passenger}</td>
                  <td>{ride.driver}</td>
                  <td className="route-cell">{ride.pickup} → {ride.drop}</td>
                  <td className="fare-cell">{money(ride.fare)}</td>
                  <td>
                    <span className={`status-badge ${ride.status.toLowerCase()}`}>
                      {ride.status}
                    </span>
                  </td>
                </tr>
              ))}

              {recentRides.length === 0 && (
                <tr>
                  <td colSpan="6" className="empty-drivers">No rides yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="dashboard-footer">
        YellaRide Admin Panel
        <span>•</span>
        Built for smarter mobility
      </footer>
    </>
  );
}

function StatCard({ title, value, icon: Icon, iconClass, note }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span className="stat-title">{title}</span>
        <div className={`stat-icon ${iconClass}`}>
          <Icon size={21} />
        </div>
      </div>

      <h2>{value}</h2>

      <div className="stat-bottom">
        <span className="stat-note">{note}</span>
      </div>
    </div>
  );
}

function SummaryRow({ label, count, percent, icon: Icon, iconClass, fillClass, textClass }) {
  return (
    <>
      <div className="summary-item">
        <div className={`summary-icon ${iconClass}`}><Icon size={20} /></div>
        <div className="summary-text">
          <span>{label}</span>
          <strong>{count} {count === 1 ? 'ride' : 'rides'}</strong>
        </div>
        <div className={`summary-percent ${textClass}`}>{percent}%</div>
      </div>
      <div className="progress-track">
        <div className={`progress-fill ${fillClass}`} style={{ width: `${percent}%` }} />
      </div>
    </>
  );
}
