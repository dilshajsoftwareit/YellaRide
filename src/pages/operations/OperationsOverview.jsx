import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { PageTitle, Stats, Panel, Badge, RideMap, ViewButton } from './OpsShared';
import { resetDemoData } from '../../config/demoReset';
import { availabilityOf, hasDriver, isWaiting, rideTime, duration } from './opsLogic';
import { buildOpsAlerts, buildDelays, scheduledState, zoneBalance, until } from './opsLogic';

export default function OperationsOverview({ data, now, openRide, goTo }) {
  const { rideRecords, drivers, rideHistory, ops, sos, incidents, scheduled, tasks, operator } = data;
  const count = status => rideRecords.filter(r => r.status === status).length;
  const availability = drivers.map(d => availabilityOf(d, rideRecords, drivers, ops));
  const drivingCount = status => availability.filter(a => a === status).length;
  const waitingRides = rideRecords.filter(isWaiting);
  const waiting = waitingRides.length;
  const assignedNotStarted = rideRecords.filter(r => r.status === 'Pending' && hasDriver(r)).length;

  const alerts = buildOpsAlerts(data, now).filter(a => a.status !== 'Handled' && a.priority !== 'Low');
  const activity = Object.entries(rideHistory || {})
    .flatMap(([rideId, items]) => items.map(item => ({ rideId, ...item })))
    .sort((a, b) => (b.at || 0) - (a.at || 0))
    .slice(0, 8);

  const activeSos = sos.filter(s => s.status === 'Active').length;
  const delayed = buildDelays(rideRecords, rideHistory, now).length;
  const openIncidents = incidents.filter(i => i.status === 'Open' || i.status === 'In Progress').length;
  const nextHour = scheduled.filter(s => s.status === 'Scheduled' && s.at >= now && s.at - now < 60 * 60000).length;
  const atRisk = scheduled.filter(s => ['At risk', 'Overdue'].includes(scheduledState(s, now))).length;
  const avgWait = waiting ? duration(waitingRides.reduce((t, r) => t + (now - rideTime(r)), 0) / waiting) : 'None';
  const { rows: zones } = zoneBalance(rideRecords, drivers, ops, scheduled, now);
  const demand = zones.reduce((t, z) => t + z.demand, 0);
  const supply = zones.reduce((t, z) => t + z.supply, 0);
  const myTasks = tasks.filter(t => t.status !== 'Done' && t.assignee === operator);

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
    <div style={{ height: 230 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={items}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9edf3" />
          <XAxis dataKey="name" axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={30} />
          <Tooltip />
          <Bar dataKey="count" name="Count" fill={color} radius={[4, 4, 0, 0]} maxBarSize={42} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <>
      <PageTitle title="Operations Overview" text="What is happening with rides and drivers right now.">
        <div className="date-chip">{new Date(now).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</div>
        <ViewButton onClick={() => { if (window.confirm('Reset all demo rides, SOS, tickets and calls to the starting data?')) resetDemoData(); }}>Reset demo data</ViewButton>
      </PageTitle>

      <Stats items={[
        { label: 'Active SOS', value: activeSos, note: 'Need a response', tone: activeSos ? 'bad' : '', onClick: () => goTo('SOS & Emergency Management') },
        { label: 'Delayed Rides', value: delayed, note: 'Late pickup or trip', tone: delayed ? 'warn' : '', onClick: () => goTo('Ride Delay Management') },
        { label: 'Open Incidents', value: openIncidents, note: 'Not yet resolved', tone: openIncidents ? 'warn' : '', onClick: () => goTo('Incident Management') },
        { label: 'Scheduled Next Hour', value: nextHour, note: atRisk ? `${atRisk} at risk` : 'All covered', tone: atRisk ? 'bad' : '', onClick: () => goTo('Scheduling & Shared Rides') },
        { label: 'Average Wait', value: avgWait, note: 'Unassigned requests', onClick: () => goTo('Driver Dispatch & Allocation') },
        { label: 'Demand vs Supply', value: `${demand} / ${supply}`, note: 'Requests / free drivers', tone: demand > supply ? 'bad' : '', onClick: () => goTo('DemandRadar') },
        { label: 'My Open Tasks', value: myTasks.length, note: 'Assigned to you', onClick: () => goTo('Operations Team & Task Management') }
      ]} />

      <Stats items={[
        { label: 'Live Rides', value: count('Ongoing'), note: 'In progress', onClick: () => goTo('Live Ride Monitoring') },
        { label: 'Waiting for Driver', value: waiting, note: 'Unassigned requests', tone: waiting ? 'warn' : '', onClick: () => goTo('Driver Dispatch & Allocation') },
        { label: 'Completed Rides', value: count('Completed'), note: 'All records', onClick: () => goTo('Ride Management') },
        { label: 'Cancelled Rides', value: count('Cancelled'), note: 'All records', onClick: () => goTo('Cancellation Management') },
        { label: 'Available Drivers', value: drivingCount('Available'), note: 'Ready for rides', onClick: () => goTo('Driver Monitoring') },
        { label: 'Busy Drivers', value: drivingCount('Busy'), note: 'Assigned or driving', onClick: () => goTo('Driver Monitoring') },
        { label: 'Offline / Break', value: drivingCount('Offline') + drivingCount('Break'), note: 'Not taking rides', onClick: () => goTo('Driver Monitoring') }
      ]} />

      <div className="ops-grid">
        <Panel title={`Needs Action (${alerts.length})`} text="Most urgent first. Each row opens its own module."
          actions={<ViewButton onClick={() => goTo('Notifications & Alerts')}>All alerts</ViewButton>}>
          {alerts.length ? (
            <ul className="ops-list ops-scroll">
              {alerts.map(a => (
                <li key={a.id}>
                  <Badge value={a.priority} />
                  <span className="ops-grow"><strong>{a.type}</strong><small>{a.text}</small></span>
                  <div className="om-actions">
                    {a.rideId && <ViewButton onClick={() => openRide(a.rideId)}>Ride</ViewButton>}
                    <ViewButton onClick={() => goTo(a.page)}>Open</ViewButton>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="ops-muted">Nothing needs action right now.</p>}
        </Panel>

        <Panel title="City Map" text="Open rides" actions={<ViewButton onClick={() => goTo('Live Map & Location Tracking')}>Open full map</ViewButton>}>
          <RideMap rides={rideRecords} now={now} onSelect={openRide} height={360} />
        </Panel>
      </div>

      <div className="ops-grid">
        <Panel title="Ride Status" text="Same definitions as the cards above">{chart(rideChart, '#6366f1')}</Panel>
        <Panel title="Driver Availability">{chart(driverChart, '#0f9f6e')}</Panel>
      </div>

      <div className="ops-grid">
        <Panel title="DemandRadar" text="Zones with the biggest gap first" actions={<ViewButton onClick={() => goTo('DemandRadar')}>Open</ViewButton>}>
          <ul className="ops-list">
            {[...zones].sort((a, b) => a.gap - b.gap).slice(0, 4).map(z => (
              <li key={z.zone.id}><span className="ops-grow"><strong>{z.zone.name}</strong><small>{z.demand} waiting · {z.supply} drivers free</small></span><Badge value={z.status} /></li>
            ))}
          </ul>
        </Panel>
        <Panel title="My Tasks" text="Assigned to you" actions={<ViewButton onClick={() => goTo('Operations Team & Task Management')}>Open</ViewButton>}>
          {myTasks.length ? (
            <ul className="ops-list">
              {myTasks.slice(0, 5).map(t => <li key={t.id}><Badge value={t.priority} /><span className="ops-grow"><strong>{t.title}</strong><small>{t.id}</small></span><small>{until(t.due, now)}</small></li>)}
            </ul>
          ) : <p className="ops-muted">You have no open tasks.</p>}
        </Panel>
      </div>

      <Panel title="Recent Activity" text="Latest actions on rides, with who did them">
        {activity.length ? (
          <ul className="ops-list">
            {activity.map((item, i) => (
              <li key={`${item.rideId}-${i}`}>
                <ViewButton onClick={() => openRide(item.rideId)}>{item.rideId}</ViewButton>
                <span className="ops-grow">{item.action}</span>
                <small>{item.by || 'Operator'}</small>
                <small>{item.date}</small>
              </li>
            ))}
          </ul>
        ) : <p className="ops-muted">Actions such as assigning or cancelling a ride appear here.</p>}
      </Panel>
    </>
  );
}
