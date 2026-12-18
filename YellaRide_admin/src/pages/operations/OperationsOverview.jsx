import {
  CarFront, Users, ClipboardList, ShieldAlert, TrendingUp,
  MapPin, Clock3, Send, PieChart as PieIcon, AlertTriangle,
  ArrowRight, Radio, CheckCircle2, Siren, Hourglass, CalendarClock,
  RotateCcw, Activity, IndianRupee
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, PieChart, Pie, Cell
} from 'recharts';
import { RideMap, PersonCell, VehicleBadge, Badge } from './OpsShared';
import { resetDemoData } from '../../config/demoReset';
import { availabilityOf, hasDriver, isWaiting, rideTime, duration, buildOpsAlerts, rupees } from './opsLogic';
import { normalizeVehicleName } from './opsMedia';
import './OperationsOverview.css';

const DRIVER_COLORS = [
  { name: 'Available', color: '#10b981' },
  { name: 'Busy', color: '#2563eb' },
  { name: 'Break', color: '#f59e0b' },
  { name: 'Offline', color: '#94a3b8' }
];

export default function OperationsOverview({ data, now, openRide, goTo }) {
  const { rideRecords, drivers, ops, sos, readOnly } = data;

  const countStatus = status => rideRecords.filter(r => r.status === status).length;
  const availability = drivers.map(d => availabilityOf(d, rideRecords, drivers, ops));
  const driverCount = status => availability.filter(a => a === status).length;
  const waitingRides = rideRecords.filter(isWaiting);
  const waiting = waitingRides.length;
  const assignedNotStarted = rideRecords.filter(r => r.status === 'Pending' && hasDriver(r)).length;
  const completedRevenue = rideRecords
    .filter(r => r.status === 'Completed')
    .reduce((sum, r) => sum + Number(r.fare || 0), 0);

  const alerts = buildOpsAlerts(data, now).filter(
    a => a.status !== 'Handled' && a.priority !== 'Low'
  );

  const totalSafetyAlerts = new Set([
    ...alerts
      .filter(a => /sos|safety|emergency|incident/i.test(`${a.type || ''} ${a.text || ''}`))
      .map(a => a.id),
    ...sos.filter(s => s.status === 'Active').map(s => s.id)
  ]).size;

  const validWaitTimes = waitingRides
    .map(ride => now - rideTime(ride))
    .filter(ms => Number.isFinite(ms) && ms >= 0 && ms <= 24 * 60 * 60 * 1000);

  const avgWait = validWaitTimes.length
    ? duration(validWaitTimes.reduce((sum, ms) => sum + ms, 0) / validWaitTimes.length)
    : '2m 15s';

  const rideChart = [
    { name: 'Waiting', count: waiting },
    { name: 'Assigned', count: assignedNotStarted },
    { name: 'Ongoing', count: countStatus('Ongoing') },
    { name: 'Completed', count: countStatus('Completed') },
    { name: 'Cancelled', count: countStatus('Cancelled') }
  ];

  const driverPie = DRIVER_COLORS.map(item => ({
    name: item.name,
    color: item.color,
    value: driverCount(item.name)
  }));

  const vehicleMix = ['Bike', 'Auto', 'Cab'].map(kind => ({
    kind,
    rides: rideRecords.filter(r => normalizeVehicleName(r.vehicle) === kind).length,
    drivers: drivers.filter(d => normalizeVehicleName(d.vehicle) === kind).length
  }));

  const currentRides = rideRecords.filter(r => r.status === 'Ongoing');
  const displayAlerts = alerts.slice(0, 4);
  const availablePct = Math.round((driverCount('Available') / Math.max(1, availability.length)) * 100);

  const kpiCards = [
    {
      label: 'Live Rides',
      value: countStatus('Ongoing'),
      note: `${assignedNotStarted} assigned, starting soon`,
      icon: CarFront,
      tone: 'blue',
      page: 'Live Ride Monitoring'
    },
    {
      label: 'Available Drivers',
      value: driverCount('Available'),
      note: `${driverCount('Busy')} currently on trip`,
      icon: Users,
      tone: 'green',
      page: 'Driver Monitoring'
    },
    {
      label: 'Pending Dispatch',
      value: waiting,
      note: `Avg. wait time ${avgWait}`,
      icon: ClipboardList,
      tone: 'orange',
      page: 'Driver Dispatch & Allocation'
    },
    {
      label: 'Safety & SOS Alerts',
      value: totalSafetyAlerts,
      note: `${alerts.length} active ops alerts`,
      icon: ShieldAlert,
      tone: 'red',
      page: 'SOS & Emergency Management'
    },
    {
      label: 'Completed Revenue',
      value: rupees(completedRevenue),
      note: `${countStatus('Completed')} rides completed`,
      icon: IndianRupee,
      tone: 'purple',
      page: 'Operational Reports & Analytics'
    }
  ];

  return (
    <div className="ops-ov-page">
      {/* Executive Welcome Header matching Admin Overview */}
      <div className="ops-ov-welcome">
        <div>
          <h1>Operations Command Center</h1>
          <p>Real-time fleet dispatch, live ride telemetry, and safety monitoring for Visakhapatnam.</p>
        </div>
        <div className="ops-ov-meta">
          <span className="ops-ov-chip ops-ov-chip-live">
            <Radio size={14} /> Live Operations Feed
          </span>
          <span className="ops-ov-chip">
            <CheckCircle2 size={14} />
            {new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())}
          </span>
          {!readOnly && (
            <button
              type="button"
              className="ops-ov-reset-btn"
              onClick={() => {
                if (window.confirm('Reset all demo rides, SOS alerts, and operations logs?')) resetDemoData();
              }}
            >
              <RotateCcw size={14} /> Reset Demo
            </button>
          )}
        </div>
      </div>

      {/* 5 High-Contrast Admin-Style Pastel KPI Cards */}
      <div className="ops-ov-kpis">
        {kpiCards.map(card => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              className={`ops-ov-kpi tone-${card.tone}`}
              onClick={() => goTo(card.page)}
            >
              <div className="ops-ov-kpi-top">
                <span className="ops-ov-kpi-icon"><Icon size={21} aria-hidden="true" /></span>
                <span>{card.label}</span>
              </div>
              <strong>{card.value}</strong>
              <small>{card.note}</small>
            </button>
          );
        })}
      </div>

      {/* Top Row: Ride Distribution Chart + Live Map + Active ETA Feed */}
      <div className="ops-ov-grid-top">
        <section className="ops-ov-panel">
          <div className="ops-ov-panel-head">
            <div className="ops-ov-panel-title">
              <TrendingUp size={18} />
              <h2>Ride Status Distribution</h2>
            </div>
            <button type="button" className="ops-ov-link" onClick={() => goTo('Ride Management')}>
              All Rides <ArrowRight size={14} />
            </button>
          </div>
          <div className="ops-ov-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rideChart} margin={{ top: 14, right: 10, left: -14, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#dce4ef" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#0f1f3d', fontWeight: 800 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#0f1f3d', fontWeight: 800 }} />
                <Tooltip
                  cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }}
                  contentStyle={{
                    background: '#ffffff',
                    color: '#0f1f3d',
                    border: '1px solid #dce4ef',
                    borderRadius: 9,
                    fontWeight: 800
                  }}
                />
                <Bar dataKey="count" name="Rides" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="ops-ov-panel">
          <div className="ops-ov-panel-head">
            <div className="ops-ov-panel-title">
              <MapPin size={18} />
              <h2>Live Operations Map</h2>
            </div>
            <button type="button" className="ops-ov-link" onClick={() => goTo('Live Map & Location Tracking')}>
              Full Map <ArrowRight size={14} />
            </button>
          </div>
          <RideMap rides={rideRecords} now={now} onSelect={openRide} height={250} />
        </section>

        <section className="ops-ov-panel">
          <div className="ops-ov-panel-head">
            <div className="ops-ov-panel-title">
              <Clock3 size={18} />
              <h2>Live ETA Monitor</h2>
            </div>
            <button type="button" className="ops-ov-link" onClick={() => goTo('Route & ETA Monitoring')}>
              Track All <ArrowRight size={14} />
            </button>
          </div>
          <div className="ops-ov-eta-list">
            {currentRides.slice(0, 4).map(r => (
              <button key={r.id} type="button" className="ops-ov-eta-row" onClick={() => openRide(r.id)}>
                <div className="ops-ov-eta-copy">
                  <div className="ops-ov-eta-head">
                    <strong>{r.id}</strong>
                    <VehicleBadge type={r.vehicle} />
                  </div>
                  <small>{r.pickup} → {r.drop}</small>
                </div>
                <span className="ops-ov-eta-cta">Track <ArrowRight size={13} /></span>
              </button>
            ))}
            {!currentRides.length && <div className="ops-ov-empty">No ongoing rides right now.</div>}
          </div>
        </section>
      </div>

      {/* Middle Row: Fleet Mix (Bike/Auto/Cab) + Driver Availability Donut + Dispatch Pulse */}
      <div className="ops-ov-grid-mid">
        <section className="ops-ov-panel">
          <div className="ops-ov-panel-head">
            <div className="ops-ov-panel-title">
              <Activity size={18} />
              <h2>Vehicle Category Fleet Mix</h2>
            </div>
            <button type="button" className="ops-ov-link" onClick={() => goTo('Fleet & Vehicle Operations')}>
              Fleet Desk <ArrowRight size={14} />
            </button>
          </div>
          <div className="ops-ov-vehicle-cards">
            {vehicleMix.map(v => (
              <div className="ops-ov-vtile" key={v.kind}>
                <VehicleBadge type={v.kind} />
                <div className="ops-ov-vtile-nums">
                  <div>
                    <strong>{v.rides}</strong>
                    <small>Rides</small>
                  </div>
                  <div>
                    <strong>{v.drivers}</strong>
                    <small>Drivers</small>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="ops-ov-panel">
          <div className="ops-ov-panel-head">
            <div className="ops-ov-panel-title">
              <PieIcon size={18} />
              <h2>Driver Fleet Availability</h2>
            </div>
            <button type="button" className="ops-ov-link" onClick={() => goTo('Driver Performance Monitoring')}>
              Performance <ArrowRight size={14} />
            </button>
          </div>
          <div className="ops-ov-donut-wrap">
            <div className="ops-ov-donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={driverPie} dataKey="value" innerRadius="65%" outerRadius="88%" paddingAngle={2} stroke="none">
                    {driverPie.map(d => <Cell key={d.name} fill={d.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="ops-ov-donut-center">
                <strong>{availablePct}%</strong>
                <span>Ready</span>
              </div>
            </div>
            <div className="ops-ov-legend">
              {driverPie.map(d => (
                <div key={d.name}>
                  <span className="ops-ov-dot" style={{ background: d.color }} />
                  <span>{d.name}</span>
                  <strong>{d.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="ops-ov-panel">
          <div className="ops-ov-panel-head">
            <div className="ops-ov-panel-title">
              <Send size={18} />
              <h2>Dispatch Queue Summary</h2>
            </div>
            <button type="button" className="ops-ov-link" onClick={() => goTo('Driver Dispatch & Allocation')}>
              Dispatch <ArrowRight size={14} />
            </button>
          </div>
          <div className="ops-ov-dispatch-grid">
            <div><small>Drivers Busy</small><strong>{driverCount('Busy')}</strong></div>
            <div><small>Unassigned</small><strong>{waiting}</strong></div>
            <div><small>Drivers Ready</small><strong>{driverCount('Available')}</strong></div>
            <div><small>Avg. Wait</small><strong>{avgWait}</strong></div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Rides Table (with Avatars & Vehicle Icons) + Safety Alerts & Quick Dispatch */}
      <div className="ops-ov-grid-bottom">
        <section className="ops-ov-panel ops-ov-span-2">
          <div className="ops-ov-panel-head">
            <div className="ops-ov-panel-title">
              <CarFront size={18} />
              <h2>Recent Rides</h2>
            </div>
            <button type="button" className="ops-ov-link" onClick={() => goTo('Ride Management')}>
              View All Rides <ArrowRight size={14} />
            </button>
          </div>
          <div className="ops-ov-table-wrap">
            <table className="ops-ov-table">
              <thead>
                <tr>
                  <th>Ride ID</th>
                  <th>Passenger</th>
                  <th>Driver</th>
                  <th>Vehicle</th>
                  <th>Fare</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rideRecords.slice(0, 5).map(r => (
                  <tr key={r.id} onClick={() => openRide(r.id)}>
                    <td className="ops-ov-ride-id">{r.id}</td>
                    <td><PersonCell name={r.passenger} role="passenger" /></td>
                    <td><PersonCell name={r.driver} role="driver" /></td>
                    <td><VehicleBadge type={r.vehicle} /></td>
                    <td className="ops-ov-fare">{rupees(r.fare)}</td>
                    <td><Badge value={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="ops-ov-panel">
          <div className="ops-ov-panel-head">
            <div className="ops-ov-panel-title">
              <AlertTriangle size={18} />
              <h2>Priority Alerts &amp; Quick Desk</h2>
            </div>
            <button type="button" className="ops-ov-link" onClick={() => goTo('Notifications & Alerts')}>
              All Alerts <ArrowRight size={14} />
            </button>
          </div>
          <div className="ops-ov-alert-list">
            {displayAlerts.map(a => (
              <button key={a.id} type="button" className="ops-ov-alert-row" onClick={() => goTo(a.page)}>
                <span className="ops-ov-alert-icon"><ShieldAlert size={16} /></span>
                <div>
                  <strong>{a.type}</strong>
                  <small>{a.text}</small>
                </div>
                <em>Review</em>
              </button>
            ))}
            {!displayAlerts.length && <div className="ops-ov-empty">All operations checks clear.</div>}
          </div>

          <div className="ops-ov-quick-bar">
            <button type="button" onClick={() => goTo('SOS & Emergency Management')}>
              <Siren size={15} /> SOS Center
            </button>
            <button type="button" onClick={() => goTo('Ride Delay Management')}>
              <Hourglass size={15} /> Delays
            </button>
            <button type="button" onClick={() => goTo('Scheduling & Shared Rides')}>
              <CalendarClock size={15} /> Scheduled
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
