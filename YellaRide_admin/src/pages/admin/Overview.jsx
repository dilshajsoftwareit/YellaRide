
import { useState } from "react";
import {
  CarFront, Users, Coins, Activity, UserRoundCheck,
  MapPin, ShieldAlert, TrendingUp, ArrowRight,
  Clock3, Sparkles, CheckCircle2, Maximize2
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell
} from "recharts";
import { AdminLiveMapPreview, AdminLiveMapModal } from "../../components/maps/AdminLiveMap";
import "./Overview.css";

const rideTrend = [
  { day: "Tue", rides: 760 },
  { day: "Wed", rides: 820 },
  { day: "Thu", rides: 896 },
  { day: "Fri", rides: 1020 },
  { day: "Sat", rides: 1138 },
  { day: "Sun", rides: 1086 },
  { day: "Mon", rides: 1248 }
];

const vehicles = [
  { name: "Bike & Bike Lite", value: 498, color: "#087cff" },
  { name: "Auto & Priority", value: 312, color: "#f59e0b" },
  { name: "Shared Autos", value: 148, color: "#8b5cf6" },
  { name: "Cab Premium", value: 162, color: "#10b981" },
  { name: "Parcel Delivery", value: 128, color: "#ec4899" }
];

const stats = [
  {
    label: "Total Rides", value: "1,248",
    change: "+12.8% from last week",
    icon: CarFront, tone: "rides"
  },
  {
    label: "Active Drivers", value: "324",
    change: "+6.7% from last week",
    icon: UserRoundCheck, tone: "drivers"
  },
  {
    label: "Passengers", value: "5,892",
    change: "+14.2% from last week",
    icon: Users, tone: "passengers"
  },
  {
    label: "Revenue", value: "₹4,86,320",
    change: "+18.5% from last week",
    icon: Coins, tone: "revenue"
  },
  {
    label: "System Activity", value: "98.7%",
    change: "Platform uptime",
    icon: Activity, tone: "activity"
  }
];

const rides = [
  ["YR-2008", "Priya Sharma", "Ravi Kumar", "Cab Premium", "₹480", "Completed"],
  ["PCL-4002", "Neha Reddy", "Rahul Sharma", "Parcel (< 10 kg)", "₹85", "Ongoing"],
  ["YR-2007", "Arun Kumar", "Kiran Rao", "Auto Priority", "₹180", "Completed"],
  ["YR-2006", "Ananya Das", "Naveen Babu", "Bike Lite", "₹95", "Ongoing"],
  ["YR-2005", "Rohit Varma", "Manoj S", "Shared Autos", "₹60", "Completed"]
];

const alerts = [
  {
    title: "10 unresolved support tickets",
    detail: "Require immediate attention",
    action: "Review", tone: "critical"
  },
  {
    title: "5 driver documents expiring soon",
    detail: "Within next 7 days",
    action: "View", tone: "warning"
  },
  {
    title: "2 safety incidents reported",
    detail: "Under review by the operations team",
    action: "Check", tone: "information"
  }
];

function Panel({ title, icon: Icon, action, children, className = "" }) {
  return (
    <section className={`overview-panel ${className}`}>
      <div className="overview-panel-header">
        <div className="overview-panel-title">
          <Icon size={19} aria-hidden="true" />
          <h2>{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function KPICard({ item }) {
  const Icon = item.icon;
  return (
    <article className={`overview-kpi overview-kpi-${item.tone}`}>
      <div className="overview-kpi-top">
        <Icon size={29} aria-hidden="true" />
        <span>{item.label}</span>
      </div>
      <strong className="overview-kpi-value">{item.value}</strong>
      <span className="overview-kpi-change">{item.change}</span>
    </article>
  );
}

export default function Overview({ onNavigate = () => {} }) {
  const [liveMapOpen, setLiveMapOpen] = useState(false);

  return (
    <div className="overview-page">
      <div className="overview-welcome">
        <div>
          <h1>Welcome Back, Admin! 👋</h1>
          <p>Here's what's happening with YellaRide today.</p>
        </div>
        <div className="overview-welcome-meta">
          <span className="overview-demo-indicator">
            <CheckCircle2 size={15} /> Demo Dashboard
          </span>
          <span className="overview-date">
            {new Intl.DateTimeFormat("en-IN", {
              day: "2-digit", month: "short", year: "numeric"
            }).format(new Date())}
          </span>
        </div>
      </div>

      <div className="overview-kpi-grid">
        {stats.map(item => <KPICard key={item.label} item={item} />)}
      </div>

      <div className="overview-grid">
        <Panel
          title="Weekly Ride Trend"
          icon={TrendingUp}
          className="overview-chart-panel"
          action={
            <button className="overview-link" onClick={() => onNavigate("activity")}>
              View Details <ArrowRight size={15} />
            </button>
          }
        >
          <div className="overview-chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rideTrend} margin={{ top: 20, right: 15, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="rideTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1685ff" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#1685ff" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid, #dce4ef)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: "var(--text-primary, #14243d)", fontSize: 12, fontWeight: 700 }} />
                <YAxis tick={{ fill: "var(--text-primary, #14243d)", fontSize: 11, fontWeight: 600 }} />
                
<Tooltip
  labelFormatter={() => ""}
  formatter={(value) => [
    Number(value).toLocaleString("en-IN"),
    "Rides"
  ]}
  contentStyle={{
    background: "var(--surface-card, #fff)",
    color: "var(--text-primary, #14243d)",
    border: "1px solid var(--border-color, #dce4ef)",
    borderRadius: 8,
    fontWeight: 700
  }}
  itemStyle={{
    color: "var(--text-primary, #14243d)",
    fontWeight: 700
  }}
  cursor={{
    stroke: "var(--border-color, #dce4ef)",
    strokeDasharray: "3 3"
  }}
/>

                <Area
                  type="monotone"
                  dataKey="rides"
                  name="Rides"
                  stroke="#1685ff"
                  strokeWidth={3}
                  fill="url(#rideTrendFill)"
                  dot={{ r: 4, fill: "#1685ff" }}
                  activeDot={{ r: 6 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Vehicle-wise Performance" icon={Activity}>
          <div className="overview-vehicle-content">
            <div className="overview-donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={vehicles}
                    dataKey="value"
                    innerRadius="67%"
                    outerRadius="88%"
                    paddingAngle={1}
                    stroke="none"
                  >
                    {vehicles.map(v => <Cell key={v.name} fill={v.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="overview-donut-center">
                <strong>1,248</strong>
                <span>Rides</span>
              </div>
            </div>
            <div className="overview-legend">
              {vehicles.map(v => (
                <div key={v.name}>
                  <span className="overview-legend-dot" style={{ background: v.color }} />
                  <span>{v.name}</span>
                  <strong>{Math.round(v.value / 1248 * 100)}% ({v.value})</strong>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel
          title="Live Operations Map"
          icon={MapPin}
          action={
            <button
              type="button"
              className="overview-link"
              onClick={() => setLiveMapOpen(true)}
            >
              Expand Map <Maximize2 size={14} />
            </button>
          }
        >
          <AdminLiveMapPreview onExpand={() => setLiveMapOpen(true)} />
        </Panel>

        <Panel title="AI Demand Prediction" icon={Sparkles}>
          <div className="overview-ai-content">
            <span className="overview-ai-label">Python AI · Future Integration</span>
            <TrendingUp size={32} />
            <h3>High demand expected in MVP Colony & Gajuwaka</h3>
            <p>Predicted ride increase: <strong>+28%</strong> (Next 3 hours)</p>
            <small>Illustrative prediction for frontend demo</small>
          </div>
        </Panel>

        <Panel
          title="Recent Rides"
          icon={CarFront}
          action={
            <button className="overview-link" onClick={() => onNavigate("activity")}>
              View All <ArrowRight size={15} />
            </button>
          }
        >
          <div className="overview-table-scroll">
            <table className="overview-rides-table">
              <thead>
                <tr>
                  <th>Ride ID</th><th>Passenger</th><th>Driver</th>
                  <th>Vehicle</th><th>Fare</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rides.map(r => (
                  <tr key={r[0]}>
                    {r.slice(0, 5).map((value, i) => <td key={i}>{value}</td>)}
                    <td>
                      <span className={`overview-status status-${r[5].toLowerCase()}`}>
                        {r[5]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          title="Safety & Action Alerts"
          icon={ShieldAlert}
          action={
            <button className="overview-link" onClick={() => onNavigate("activity")}>
              View All <ArrowRight size={15} />
            </button>
          }
        >
          <div className="overview-alert-list">
            {alerts.map(alert => (
              <div className={`overview-alert overview-alert-${alert.tone}`} key={alert.title}>
                <Clock3 size={19} />
                <div>
                  <strong>{alert.title}</strong>
                  <span>{alert.detail}</span>
                </div>
                <button type="button" onClick={() => onNavigate("activity")}>
                  {alert.action}
                </button>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <AdminLiveMapModal open={liveMapOpen} onClose={() => setLiveMapOpen(false)} />
    </div>
  );
}
