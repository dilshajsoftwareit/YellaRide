import { useEffect, useMemo, useState } from 'react';
import {
  Ticket, CheckCircle2, Clock3, AlertTriangle, ShieldCheck,
  TrendingUp, PieChart as PieIcon, Activity, Headset,
  ArrowRight, Plus, PhoneCall, Users, SearchCheck, History
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell
} from 'recharts';
import { readSupport } from '../../support/supportStore';
import { SupportBadge, SupportNotice } from '../../support/SupportShared';
import './SupportOverview.css';

const weeklyTrend = [
  { day: 'Tue', tickets: 18, resolved: 14 },
  { day: 'Wed', tickets: 24, resolved: 21 },
  { day: 'Thu', tickets: 21, resolved: 19 },
  { day: 'Fri', tickets: 29, resolved: 25 },
  { day: 'Sat', tickets: 26, resolved: 23 },
  { day: 'Sun', tickets: 31, resolved: 28 },
  { day: 'Mon', tickets: 34, resolved: 30 }
];

const CATEGORY_COLORS = [
  { key: 'Ride & Fare', match: ['Ride & Fare Issues', 'Ride'], color: '#2563eb' },
  { key: 'Payments', match: ['Payment Issues', 'Payments', 'Refund'], color: '#10b981' },
  { key: 'Captain & Vehicle', match: ['Captain & Vehicle Issues', 'Safety', 'Behavior'], color: '#ef4444' },
  { key: 'Parcel Issues', match: ['Parcel Issues'], color: '#8b5cf6' },
  { key: 'App & Others', match: ['App Not Working', 'Others', 'Technical', 'Lost Item'], color: '#f59e0b' }
];

export default function SupportOverview({ readOnly = false, navigate = () => {} }) {
  const [data, setData] = useState(readSupport);

  useEffect(() => {
    const sync = () => setData(readSupport());
    window.addEventListener('yellaride-support-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('yellaride-support-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const tickets = useMemo(() => data.tickets || [], [data.tickets]);
  const openCount = tickets.filter(t => t.status === 'Open').length;
  const resolvedCount = tickets.filter(t => t.status === 'Resolved').length;
  const escalatedCount = tickets.filter(t => t.status === 'Escalated').length;
  const slaRate = tickets.length
    ? `${Math.min(99.2, (88 + (resolvedCount / tickets.length) * 12)).toFixed(1)}%`
    : '95.0%';

  const categoryData = useMemo(() => {
    const known = new Set(CATEGORY_COLORS.slice(0, 4).flatMap(c => c.match));
    return CATEGORY_COLORS.map((item, idx) => ({
      name: item.key,
      color: item.color,
      value: idx === 4
        ? tickets.filter(t => !known.has(t.category)).length
        : tickets.filter(t => item.match.includes(t.category)).length
    }));
  }, [tickets]);

  const urgentOpen = useMemo(
    () =>
      tickets
        .filter(t => t.status !== 'Resolved')
        .sort((a, b) => {
          const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
          return (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9);
        })
        .slice(0, 5),
    [tickets]
  );

  const kpis = [
    { label: 'Total Tickets', value: tickets.length, sub: 'All tracked requests', icon: Ticket, tone: 'blue' },
    { label: 'Resolved Cases', value: resolvedCount, sub: `${Math.round((resolvedCount / Math.max(1, tickets.length)) * 100)}% closure rate`, icon: CheckCircle2, tone: 'green' },
    { label: 'Open Queue', value: openCount, sub: 'Awaiting agent action', icon: Clock3, tone: 'orange' },
    { label: 'Escalated', value: escalatedCount, sub: 'Flagged for Admin review', icon: AlertTriangle, tone: 'red' },
    { label: 'SLA Compliance', value: slaRate, sub: 'Target ≥ 94.0%', icon: ShieldCheck, tone: 'purple' }
  ];

  const openTicketInQueue = id => {
    sessionStorage.setItem('yellaride_support_open_ticket', id);
    navigate('tickets');
  };

  return (
    <div className="yr-sp-page sp-overview-page">
      <div className="sp-ov-welcome">
        <div>
          <h1>Welcome Back, Support Team!</h1>
          <p>Live overview of YellaRide passenger &amp; driver support health today.</p>
        </div>
        <div className="sp-ov-meta">
          <span className="sp-ov-chip sp-ov-chip-live">
            <CheckCircle2 size={15} /> Support Desk Active
          </span>
          <span className="sp-ov-chip">
            {new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())}
          </span>
        </div>
      </div>

      {readOnly && (
        <SupportNotice type="readonly">
          Admin Read-Only Mode — inspect live support metrics, queues, and audit logs; editing actions are disabled.
        </SupportNotice>
      )}

      <div className="yr-sp-kpi-grid yr-sp-kpi-grid-5">
        {kpis.map(item => {
          const Icon = item.icon;
          return (
            <article className={`yr-sp-kpi yr-sp-kpi-${item.tone}`} key={item.label}>
              <div className="yr-sp-kpi-top">
                <Icon size={24} aria-hidden="true" />
                <span>{item.label}</span>
              </div>
              <strong className="yr-sp-kpi-value">{item.value}</strong>
              <span className="yr-sp-kpi-sub">{item.sub}</span>
            </article>
          );
        })}
      </div>

      <div className="sp-ov-grid">
        <section className="yr-sp-panel">
          <div className="yr-sp-panel-header">
            <div className="yr-sp-panel-title">
              <TrendingUp size={18} />
              <h2>Weekly Ticket Volume</h2>
            </div>
            <button type="button" className="yr-sp-link" onClick={() => navigate('tickets')}>
              Open Queue <ArrowRight size={14} />
            </button>
          </div>
          <div className="sp-ov-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyTrend} margin={{ top: 16, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="supportTicketFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid, #dce4ef)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: 'var(--dashboard-text, #14243d)', fontSize: 12, fontWeight: 700 }} />
                <YAxis tick={{ fill: 'var(--dashboard-text, #14243d)', fontSize: 11, fontWeight: 600 }} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--card-bg, #ffffff)',
                    color: 'var(--dashboard-text, #14243d)',
                    border: '1px solid var(--border-color, #dce4ef)',
                    borderRadius: 9,
                    fontWeight: 700
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="tickets"
                  name="Incoming"
                  stroke="#2563eb"
                  strokeWidth={2.8}
                  fill="url(#supportTicketFill)"
                  dot={{ r: 3.5, fill: '#2563eb' }}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  fill="none"
                  dot={{ r: 3, fill: '#10b981' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="yr-sp-panel">
          <div className="yr-sp-panel-header">
            <div className="yr-sp-panel-title">
              <PieIcon size={18} />
              <h2>Tickets by Category</h2>
            </div>
            <button type="button" className="yr-sp-link" onClick={() => navigate('tickets')}>
              All Tickets <ArrowRight size={14} />
            </button>
          </div>
          <div className="sp-ov-donut-wrap">
            <div className="sp-ov-donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    innerRadius="65%"
                    outerRadius="88%"
                    paddingAngle={2}
                    stroke="none"
                  >
                    {categoryData.map(c => <Cell key={c.name} fill={c.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="sp-ov-donut-center">
                <strong>{tickets.length}</strong>
                <span>Total</span>
              </div>
            </div>
            <div className="sp-ov-legend">
              {categoryData.map(c => (
                <div key={c.name}>
                  <span className="sp-ov-dot" style={{ background: c.color }} />
                  <span>{c.name}</span>
                  <strong>{c.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="yr-sp-panel">
          <div className="yr-sp-panel-header">
            <div className="yr-sp-panel-title">
              <Activity size={18} />
              <h2>Response &amp; SLA Health</h2>
            </div>
            <button type="button" className="yr-sp-link" onClick={() => navigate('resolution')}>
              SLA Board <ArrowRight size={14} />
            </button>
          </div>
          <div className="sp-ov-sla-list">
            {[
              { label: 'Avg. First Response', value: '6.8 min', pct: 86, tone: 'blue' },
              { label: 'Avg. Resolution Time', value: '2.1 hrs', pct: 78, tone: 'green' },
              { label: 'First Contact Closure', value: '74.5%', pct: 75, tone: 'purple' },
              { label: 'Escalation Ratio', value: `${Math.round((escalatedCount / Math.max(1, tickets.length)) * 100)}%`, pct: Math.min(100, Math.round((escalatedCount / Math.max(1, tickets.length)) * 100) + 12), tone: 'orange' }
            ].map(m => (
              <div className="sp-ov-sla-row" key={m.label}>
                <div>
                  <span>{m.label}</span>
                  <strong>{m.value}</strong>
                </div>
                <div className="sp-ov-bar">
                  <i className={`tone-${m.tone}`} style={{ width: `${m.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="yr-sp-panel sp-ov-span-2">
          <div className="yr-sp-panel-header">
            <div className="yr-sp-panel-title">
              <AlertTriangle size={18} />
              <h2>Priority Open Tickets</h2>
            </div>
            <button type="button" className="yr-sp-link" onClick={() => navigate('tickets')}>
              View All <ArrowRight size={14} />
            </button>
          </div>
          <div className="sp-ov-table-wrap">
            <table className="sp-ov-mini-table">
              <thead>
                <tr>
                  <th>Ticket ID</th>
                  <th>Customer</th>
                  <th>Issue</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {urgentOpen.map(t => (
                  <tr key={t.id}>
                    <td><span className="yr-sp-id-chip">{t.id}</span></td>
                    <td>
                      <strong>{t.requester}</strong>
                      <small>{t.requesterType}</small>
                    </td>
                    <td>{t.subject}</td>
                    <td><SupportBadge value={t.priority} /></td>
                    <td><SupportBadge value={t.status} /></td>
                    <td>
                      <button type="button" className="yr-sp-btn yr-sp-btn-soft yr-sp-btn-sm" onClick={() => openTicketInQueue(t.id)}>
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="yr-sp-panel">
          <div className="yr-sp-panel-header">
            <div className="yr-sp-panel-title">
              <Headset size={18} />
              <h2>Quick Workspace Actions</h2>
            </div>
          </div>
          <div className="sp-ov-quick-grid">
            {[
              { label: 'Create / Manage Tickets', desc: 'Assign & reply to queue', dest: 'tickets', icon: Plus },
              { label: 'Investigate Complaints', desc: 'Evidence & case checklist', dest: 'investigation', icon: SearchCheck },
              { label: 'Open Call Center Desk', desc: 'Callbacks & call timer', dest: 'calls', icon: PhoneCall },
              { label: 'Passenger / Driver Lookup', desc: 'Linked rides & tickets', dest: 'lookup', icon: Users },
              { label: 'Review Audit Activity', desc: 'Agent accountability log', dest: 'activity', icon: History }
            ].map(item => {
              const Icon = item.icon;
              return (
                <button key={item.dest} type="button" className="sp-ov-quick-item" onClick={() => navigate(item.dest)}>
                  <span className="sp-ov-quick-icon"><Icon size={17} /></span>
                  <div>
                    <strong>{item.label}</strong>
                    <small>{item.desc}</small>
                  </div>
                  <ArrowRight size={15} />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
