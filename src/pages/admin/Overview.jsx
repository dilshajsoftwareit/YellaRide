import { kpiTone } from '../../config/kpiTone';
import { useMemo } from 'react';
import { CarFront, Users, Wallet, Bike, TrendingUp, ArrowRight, ShieldAlert, CheckCircle2, Clock3, MapPin, Sparkles, Activity, AlertTriangle, FileCheck2 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { hasPageAccess } from '../../config/rolePermissions';
import './overviewReference.css';

const rupees = n => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const read = (key, fallback = []) => { try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; } catch { return fallback; } };
const COLORS = ['#0878ff', '#ffbc14', '#08c78b'];
const demoMapPoints = [
  [17.728, 83.307, 'Bike'], [17.712, 83.295, 'Auto'], [17.738, 83.325, 'Cab'],
  [17.701, 83.317, 'Bike'], [17.722, 83.341, 'Auto'], [17.748, 83.290, 'Cab']
];
function MiniSpark({ color }) { return <svg className="yr-spark" viewBox="0 0 160 42" preserveAspectRatio="none" aria-hidden="true"><path d="M0 34 C18 33 22 17 40 26 S68 37 84 17 S113 35 131 13 S149 18 160 6" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" /></svg>; }
function Metric({ title, value, icon: Icon, tone, note }) { return <div className={`yr-metric yr-${tone} kpi-${kpiTone(title)}`}><div className="yr-metric-line"><span className="yr-metric-icon"><Icon size={27}/></span><div><span className="yr-metric-title">{title}</span><strong>{value}</strong></div></div><span className="yr-metric-note">{note}</span><MiniSpark color={`var(--yr-accent)`}/></div>; }
function Panel({ title, icon: Icon, action, children, className = '' }) { return <section className={`yr-panel ${className}`}><div className="yr-panel-head"><h3>{Icon && <Icon size={20}/>} {title}</h3>{action}</div>{children}</section>; }
export default function Overview({ user, rideRecords = [], drivers = [], passengers = [], kycRecords = [], setActivePage }) {
  const canOpen = page => hasPageAccess(user?.role, page);
  const open = page => { if (canOpen(page)) setActivePage(page); };
  const completed = rideRecords.filter(r => r.status === 'Completed');
  const live = rideRecords.filter(r => ['Ongoing', 'In Progress', 'Accepted'].includes(r.status));
  const activeDrivers = drivers.filter(d => d.status === 'Approved' || d.status === 'Active');
  const revenue = completed.reduce((s, r) => s + Number(r.fare || 0), 0);
  const tickets = read('yellaride_support_tickets_v2', read('yellaride_support_tickets'));
  const unresolved = tickets.filter(t => t.status !== 'Resolved');
  const kycPending = kycRecords.filter(k => /pending|resubmit/i.test(String(k.status || k.overallStatus || ''))).length;
  const trend = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }, (_, i) => { const day = new Date(now); day.setDate(now.getDate() - 6 + i); return { day: day.toLocaleDateString('en-IN', { weekday: 'short' }), rides: rideRecords.filter(r => { const dt = new Date(r.requestedAt || r.date); return !isNaN(dt) && dt.toDateString() === day.toDateString(); }).length }; });
  }, [rideRecords]);
  const vehicleCounts = ['Bike', 'Auto', 'Cab'].map((name, i) => ({ name, value: drivers.filter(d => String(d.vehicle || d.vehicleType || '').toLowerCase().includes(name.toLowerCase())).length, color: COLORS[i] }));
  const vehicleTotal = vehicleCounts.reduce((sum, d) => sum + d.value, 0);
  const activities = [...rideRecords].sort((a,b) => new Date(b.requestedAt || b.date || 0) - new Date(a.requestedAt || a.date || 0)).slice(0, 4);
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return <div className="yr-reference-dashboard">
    <div className="yr-welcome"><div><h1>Welcome Back, {user?.name?.split(' ')[0] || 'Admin'}! 👋</h1><p>Here's what's happening with YellaRide today.</p></div><div className="yr-status"><span className="yr-online"><i/> Demo Dashboard</span><span className="yr-today"><Clock3 size={16}/> {date}</span></div></div>
    <div className="yr-metrics"><Metric title="Total Rides" value={rideRecords.length.toLocaleString('en-IN')} icon={CarFront} tone="blue" note="Recorded rides"/><Metric title="Active Drivers" value={activeDrivers.length.toLocaleString('en-IN')} icon={Bike} tone="green" note="Approved / active"/><Metric title="Passengers" value={passengers.length.toLocaleString('en-IN')} icon={Users} tone="purple" note="Registered passengers"/><Metric title="Revenue" value={rupees(revenue)} icon={Wallet} tone="orange" note="Completed ride fares"/></div>
    <div className="yr-primary-grid">
      <Panel title="Weekly Ride Trend" icon={TrendingUp} action={<button onClick={() => open('Ride Management')} disabled={!canOpen('Ride Management')} className="yr-link">View Details <ArrowRight size={17}/></button>}><div className="yr-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{ top: 15, right: 8, bottom: 0, left: -23 }}><defs><linearGradient id="yrBlueArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#147aff" stopOpacity={0.25}/><stop offset="100%" stopColor="#147aff" stopOpacity={0.01}/></linearGradient></defs><CartesianGrid stroke="#e3eafb" vertical={true}/><XAxis dataKey="day" tickLine={false} axisLine={false}/><YAxis allowDecimals={false} tickLine={false} axisLine={false}/><Tooltip cursor={false} labelFormatter={() => ""} /><Area dataKey="rides" type="monotone" stroke="#0878ff" strokeWidth={3} fill="url(#yrBlueArea)" dot={{r:4,fill:'#0878ff'}}/></AreaChart></ResponsiveContainer></div></Panel>
      <Panel title="Vehicle-wise Performance" icon={MapPin}><div className="yr-donut-wrap"><div className="yr-donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={vehicleTotal ? vehicleCounts : [{name:'No data',value:1,color:'#e7edf9'}]} dataKey="value" innerRadius="63%" outerRadius="85%" stroke="none">{(vehicleTotal ? vehicleCounts : [{color:'#e7edf9'}]).map((d,i)=><Cell key={i} fill={d.color}/>)}</Pie></PieChart></ResponsiveContainer><div className="yr-donut-center"><strong>{vehicleTotal}</strong><small>Vehicles</small></div></div><div className="yr-donut-legend">{vehicleCounts.map(d=><div key={d.name}><i style={{background:d.color}}/>{d.name}<strong>{vehicleTotal ? Math.round(d.value/vehicleTotal*100) : 0}%</strong></div>)}</div></div></Panel>
      <Panel title="Live Operations Map" icon={MapPin}><div className="yr-map"><MapContainer center={[17.723,83.312]} zoom={12} scrollWheelZoom={false} style={{height:'100%',width:'100%'}}><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{demoMapPoints.map(([lat,lng,type],i)=><CircleMarker key={i} center={[lat,lng]} radius={8} pathOptions={{color:'#fff',weight:2,fillColor:COLORS[['Bike','Auto','Cab'].indexOf(type)],fillOpacity:1}}><Popup>Illustrative {type} marker — not live GPS</Popup></CircleMarker>)}</MapContainer><div className="yr-map-counter"><span>Live rides</span><strong>{live.length}</strong></div></div></Panel>
    </div>
    <div className="yr-secondary-grid">
      <Panel title="AI Demand Prediction" icon={Sparkles} className="yr-ai"><span className="yr-ai-pill">Python AI • Future Integration</span><div className="yr-ai-body"><TrendingUp size={48}/><div><strong>AI prediction coming soon</strong><p>Demand forecasts and recommended driver allocation will appear here after Python AI integration.</p></div></div><div className="yr-ai-footer">Current status: frontend demonstration — no AI prediction is running yet.</div></Panel>
      <Panel title="Recent Activities" icon={Activity} action={<button className="yr-link" onClick={()=>open('Ride Management')} disabled={!canOpen('Ride Management')}>View All <ArrowRight size={16}/></button>}><div className="yr-activity-list">{activities.length ? activities.map((r,i)=><div key={r.id || i}><i className={`yr-dot yr-dot-${i%3}`}/><span>Ride {r.id || 'request'} — {r.status || 'Updated'}</span><small>{r.passenger || ''}</small></div>) : <p>No recent rides recorded.</p>}</div></Panel>
      <Panel title="Safety & Action Alerts" icon={ShieldAlert} action={<button className="yr-link" onClick={()=>open('Safety Management')} disabled={!canOpen('Safety Management')}>View All <ArrowRight size={16}/></button>}><div className="yr-alerts"><div className="yr-alert yr-alert-red"><AlertTriangle size={22}/><div><strong>Support tickets needing attention</strong><p>{unresolved.length} unresolved ticket(s)</p></div><button onClick={()=>open('Support & Complaints')} disabled={!canOpen('Support & Complaints')}>Review</button></div><div className="yr-alert yr-alert-yellow"><FileCheck2 size={22}/><div><strong>Driver KYC review</strong><p>{kycPending} pending (based on record status)</p></div><button onClick={()=>open('Driver KYC')} disabled={!canOpen('Driver KYC')}>View</button></div></div></Panel>
    </div>
    <div className="yr-bottom-note"><CheckCircle2 size={16}/> Existing ride, driver and passenger data are preserved. Map markers are illustrative; AI is a future feature.</div>
  </div>;
}
