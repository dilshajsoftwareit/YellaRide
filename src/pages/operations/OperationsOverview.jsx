import { kpiTone } from '../../config/kpiTone';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { Panel, RideMap, ViewButton } from './OpsShared';
import { resetDemoData } from '../../config/demoReset';
import { availabilityOf, hasDriver, isWaiting, rideTime, duration } from './opsLogic';
import { buildOpsAlerts } from './opsLogic';

export default function OperationsOverview({ data, now, openRide, goTo }) {
const { rideRecords, drivers, ops, sos } = data;
  const count = status => rideRecords.filter(r => r.status === status).length;
  const availability = drivers.map(d => availabilityOf(d, rideRecords, drivers, ops));
  const drivingCount = status => availability.filter(a => a === status).length;
  const waitingRides = rideRecords.filter(isWaiting);
  const waiting = waitingRides.length;
  const assignedNotStarted = rideRecords.filter(r => r.status === 'Pending' && hasDriver(r)).length;


const alerts = buildOpsAlerts(data, now).filter(
  a => a.status !== 'Handled' && a.priority !== 'Low'
);

const totalSafetyAlerts = new Set([
  ...alerts
    .filter(a =>
      /sos|safety|emergency|incident/i.test(
        `${a.type || ''} ${a.text || ''}`
      )
    )
    .map(a => a.id),

  ...sos
    .filter(s => s.status === 'Active')
    .map(s => s.id)
]).size;

 

const validWaitTimes = waitingRides
  .map((ride) => now - rideTime(ride))
  .filter((ms) =>
    Number.isFinite(ms) &&
    ms >= 0 &&
    ms <= 24 * 60 * 60 * 1000
  );

const avgWait = validWaitTimes.length
  ? duration(
      validWaitTimes.reduce((sum, ms) => sum + ms, 0) /
      validWaitTimes.length
    )
  : 'N/A';

  

  // Every card uses the same definition as the chart below, so the numbers always agree.
  const rideChart = [
    { name: 'Waiting for Driver', count: waiting },
    { name: 'Assigned', count: assignedNotStarted },
    { name: 'Ongoing', count: count('Ongoing') },
    { name: 'Completed', count: count('Completed') },
    { name: 'Cancelled', count: count('Cancelled') }
  ];
  const driverChart = ['Available', 'Busy', 'Break', 'Offline'].map(name => ({ name, count: drivingCount(name) }));

 
const chart = (items, color) => (
  <div style={{ height: 280, width: '100%' }}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={items}
        margin={{ top: 25, right: 10, left: 0, bottom: 12 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          vertical={false}
          stroke="#e9edf3"
        />

        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          interval={0}
          height={65}
          tick={{ fontSize: 12, fill: '#0b1f40', fontWeight: 800 }}
          tickFormatter={(value) => {
            const labels = {
              'Waiting for Driver': 'Waiting',
              'Assigned': 'Assigned',
              'Ongoing': 'Ongoing',
              'Completed': 'Completed',
              'Cancelled': 'Cancelled'
            };
            return labels[value] || value;
          }}
        />

        <YAxis
          allowDecimals={false}
          axisLine={false}
          tickLine={false}
          width={30}
       tick={{ fontSize: 12, fill: '#0b1f40', fontWeight: 800 }}
        />

      
<Tooltip
  cursor={false}
  isAnimationActive={false}
  content={({ active, payload }) => {
    if (!active || !payload?.length) return null;

    return (
      <div className="ride-count-tooltip">
        Count = {payload[0].value}
      </div>
    );
  }}
/>


      
<Bar
  dataKey="count"
  name="Ride Count"
  fill={color}
  radius={[4, 4, 0, 0]}
  maxBarSize={42}
  minPointSize={3}
  isAnimationActive={false}
  activeBar={false}
/>

      </BarChart>
    </ResponsiveContainer>
  </div>
);


  const currentRides = rideRecords.filter(r => r.status === 'Ongoing');
  const displayAlerts = alerts.slice(0, 3);
  const perfTotal = Math.max(availability.length, 1);
  return (
    <div className="yr-ref-dashboard yr-ops-ref">
      <div className="yr-ref-title"><div><h1>Operations Dashboard</h1><p>Ride Operations & Fleet Monitoring — Demo Data</p></div><span className="yr-ref-live">● Simulation Mode</span></div>
      <div className="yr-ref-kpis">
        {[
          {label:'Live Rides',value:count('Ongoing'),icon:'🚘',tone:'blue',page:'Live Ride Monitoring'},
          {label:'Available Drivers',value:drivingCount('Available'),icon:'👥',tone:'green',page:'Driver Monitoring'},
          {label:'Pending Requests',value:waiting,icon:'📋',tone:'purple',page:'Driver Dispatch & Allocation'},
         {label:'Safety Alerts',value:totalSafetyAlerts,icon:'🛡️',tone:'red',page:'Notifications & Alerts'}
        ].map(k=><button type="button" className={`yr-ref-kpi ${k.tone} kpi-${kpiTone(k.label)}`} key={k.label} onClick={()=>goTo(k.page)}><span className="yr-ref-icon">{k.icon}</span><span className="yr-ref-kpi-body"><strong>{k.label}</strong><b>{k.value}</b><small>Current records</small></span></button>)}
      </div>
      <div className="yr-ref-grid yr-ref-ops-top">
        <Panel title="📊 Ride Trend (Status)" text="Current ride distribution">{chart(rideChart,'#087aff')}</Panel>
        <Panel title="📍 Live Operations Map" actions={<ViewButton onClick={()=>goTo('Live Map & Location Tracking')}>Full Map →</ViewButton>}><RideMap rides={rideRecords} now={now} onSelect={openRide} height={260}/></Panel>
        <Panel title="🕒 ETA Tracking" actions={<ViewButton onClick={()=>goTo('Route & ETA Monitoring')}>View All →</ViewButton>}><div className="yr-ref-eta">{currentRides.slice(0,4).map(r=><button key={r.id} type="button" onClick={()=>openRide(r.id)}><span className="yr-ref-car">🚙</span><span><b>{r.id}</b><small>{r.pickup} → {r.drop}</small></span><em>Track →</em></button>)}{!currentRides.length&&<div className="yr-ref-empty">No ongoing rides right now</div>}</div></Panel>
      </div>
      <div className="yr-ref-grid yr-ref-ops-bottom">
        <Panel title="🚙 Dispatch Overview" actions={<ViewButton onClick={()=>goTo('Driver Dispatch & Allocation')}>View All →</ViewButton>}><div className="yr-ref-dispatch">{[{label:'Drivers Busy',v:drivingCount('Busy'),icon:'🚘'},{label:'Unassigned Requests',v:waiting,icon:'📋'},{label:'Available Drivers',v:drivingCount('Available'),icon:'👥'},{label:'Avg. Wait',v:avgWait,icon:'⏱️'}].map(i=><div key={i.label}><span>{i.icon}</span><small>{i.label}</small><b>{i.v}</b></div>)}</div></Panel>
        <Panel title="📊 Driver Performance" actions={<ViewButton onClick={()=>goTo('Driver Performance Monitoring')}>View All →</ViewButton>}><div className="yr-ref-performance"><div className="yr-ref-donut" style={{'--pct':`${drivingCount('Available')/perfTotal*100}%`}}><div><b>{Math.round(drivingCount('Available')/perfTotal*100)}%</b><small>Available</small></div></div><div className="yr-ref-legend">{driverChart.map((d,i)=><div key={d.name}><i className={`yr-ref-dot dot-${i}`}/><span>{d.name}</span><b>{d.count}</b></div>)}</div></div></Panel>
       
<Panel title="✨ AI Operations Intelligence">
  <div className="yr-ref-ai">
    <b>Coming Soon</b>

    <p>AI Demand Prediction</p>
    <p>AI Driver Matching</p>
    <p>Smart Driver Allocation</p>
    <p>AI Safety Risk Detection</p>

    <small>
      Planned AI integration — no AI predictions
      or automated AI decisions are active.
    </small>
  </div>
</Panel>

      </div>
      <div className="yr-ref-grid yr-ref-ops-bottom">
        <Panel title="🚘 Recent Rides" actions={<ViewButton onClick={()=>goTo('Ride Management')}>View All →</ViewButton>}><div className="yr-ref-table-scroll"><table className="yr-ref-table"><thead><tr><th>Ride ID</th><th>Passenger</th><th>Driver</th><th>Vehicle</th><th>Status</th></tr></thead><tbody>{rideRecords.slice(0,5).map(r=><tr key={r.id} onClick={()=>openRide(r.id)}><td>{r.id}</td><td>{r.passenger}</td><td>{r.driver||'Unassigned'}</td><td>{r.vehicle}</td><td><span className={`yr-ref-status ${String(r.status).toLowerCase()}`}>{r.status}</span></td></tr>)}</tbody></table></div></Panel>
        <Panel title="🛡️ Safety Alerts" actions={<ViewButton onClick={()=>goTo('Notifications & Alerts')}>View All →</ViewButton>}><div className="yr-ref-alerts">{displayAlerts.map(a=><button type="button" key={a.id} onClick={()=>goTo(a.page)}><span>⚠️</span><span><b>{a.type}</b><small>{a.text}</small></span><em>Review</em></button>)}{!displayAlerts.length&&<p>No active high-priority alerts</p>}</div></Panel>
        <Panel title="⚙️ Quick Actions"><div className="yr-ref-actions"><button onClick={()=>goTo('Driver Dispatch & Allocation')}>Auto Dispatch →</button><button onClick={()=>goTo('Driver Monitoring')}>Assign Driver →</button><button onClick={()=>goTo('Notifications & Alerts')}>Broadcast Alert →</button></div></Panel>
      </div>
      <div className="yr-ref-extra"><h2>Additional Operations Tools</h2><p>All your existing management modules remain available from the sidebar.</p><div className="yr-ref-extra-links">{['SOS & Emergency Management','Ride Delay Management','Incident Management','Scheduling & Shared Rides','Operations Team & Task Management'].map(page=><button key={page} onClick={()=>goTo(page)}>{page} →</button>)}</div><button className="yr-ref-reset" onClick={()=>{if(window.confirm('Reset all demo rides, SOS, tickets and calls?'))resetDemoData()}}>Reset demo data</button></div>
    </div>
  );
}
