import { kpiTone } from '../../config/kpiTone';
import {useSupportTickets} from './supportData';
import {Ticket,ClipboardList,CheckCircle2,Smile,Headset,BarChart3,Bot} from 'lucide-react';
const statuses=['Open','In Progress','Resolved'];
export default function SupportOverview(){
 const [tickets]=useSupportTickets();
 const count=s=>tickets.filter(t=>t.status===s).length;
 const categories=[...new Set(tickets.map(t=>t.category||'Other'))];
 const resolution=tickets.length?Math.round(100*count('Resolved')/tickets.length):0;
 const cards=[['Total Tickets',tickets.length,Ticket,'blue'],['Open Tickets',count('Open'),ClipboardList,'green'],['Resolved Tickets',count('Resolved'),CheckCircle2,'pink'],['Resolution Rate',`${resolution}%`,Smile,'blue']];
 return <div className="ys-page">
  <header className="ys-heading"><div><h1><Headset size={30}/> Support Dashboard</h1><p>Monitor customer issues, ticket progress and service quality.</p></div><span className="ys-demo">● Demo support data</span></header>
  <div className="ys-kpis">{cards.map(([name,value,Icon,tone])=><div className={'ys-kpi '+tone+' kpi-'+kpiTone(name)} key={name}><span className="ys-kpi-icon"><Icon size={26}/></span><div><h3>{name}</h3><strong>{value}</strong></div></div>)}</div>
  <div className="ys-grid-top">
   <section className="ys-panel"><div className="ys-panel-head"><h2><BarChart3 size={20}/> Ticket Categories</h2></div><div className="ys-bars">{categories.map(c=>{const n=tickets.filter(t=>t.category===c).length;return <div key={c}><div><span>{c}</span><b>{n}</b></div><progress max={Math.max(tickets.length,1)} value={n}/></div>})}</div></section>
   <section className="ys-panel"><h2>Ticket Status</h2><div className="ys-bars">{statuses.map(s=><div key={s}><div><span>{s}</span><b>{count(s)}</b></div><progress max={Math.max(tickets.length,1)} value={count(s)}/></div>)}</div></section>
   <section className="ys-panel"><div className="ys-panel-head"><h2>Resolution Tracking</h2></div><div className="ys-metric"><span>Resolved</span><b>{count('Resolved')}</b></div><div className="ys-metric"><span>In progress</span><b>{count('In Progress')}</b></div><div className="ys-metric"><span>Resolution rate</span><b>{resolution}%</b></div></section>
  </div>
  <div className="ys-grid-bottom">
   <section className="ys-panel"><h2>Complaint Priorities</h2><div className="ys-bars">{['Urgent','High','Medium','Low'].map(priority=><div key={priority}><div><span>{priority}</span><b>{tickets.filter(t=>t.priority===priority).length}</b></div><progress max={Math.max(tickets.length,1)} value={tickets.filter(t=>t.priority===priority).length}/></div>)}</div></section>
   <section className="ys-panel"><div className="ys-panel-head"><h2>Recent Support Tickets</h2></div><div className="ys-table-scroll"><table><thead><tr><th>Ticket</th><th>Customer</th><th>Issue</th><th>Status</th></tr></thead><tbody>{tickets.slice(0,7).map(t=><tr key={t.id}><td><b>{t.id}</b></td><td>{t.passenger||'—'}</td><td>{t.issue}</td><td><span className={'ys-chip '+t.status.toLowerCase().replaceAll(' ','-')}>{t.status}</span></td></tr>)}</tbody></table></div></section>
   <section className="ys-panel ys-ai"><Bot size={32}/><h2>YellaRide AI Support Assistant</h2><strong>Coming soon</strong><p>AI replies, automatic classification and resolution suggestions will be available after integration.</p></section>
  </div>
 </div>;
}
