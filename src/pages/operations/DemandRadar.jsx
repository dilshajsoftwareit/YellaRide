import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { PageTitle, Stats, Panel, Badge } from './OpsShared';
import { zoneBalance, expectedDemand, currentSlotIndex } from './opsLogic';
import { ZONES, SLOTS, DEMAND_HISTORY } from '../../data/opsModules';

export default function DemandRadar({ data, now, goTo }) {
  const { rideRecords, drivers, ops, scheduled } = data;
  const { rows, suggestions } = zoneBalance(rideRecords, drivers, ops, scheduled, now);
  const slot = currentSlotIndex(now);
  const demand = rows.reduce((t, r) => t + r.demand, 0);
  const supply = rows.reduce((t, r) => t + r.supply, 0);
  const max = Math.max(...Object.values(DEMAND_HISTORY).flat());
  const chart = rows.map(r => ({ name: r.zone.name, Demand: r.demand, Supply: r.supply }));

  return (
    <div className="demand-radar-page">
      <PageTitle title="Demand Radar" text="See where riders are waiting and where drivers are free.">
        <span className="ops-muted">Demand history below is sample data until the backend is connected.</span>
      </PageTitle>

      <Stats items={[
        { label: 'Waiting Requests', value: demand, note: 'Includes unassigned rides due within 1 hour', tone: demand ? 'warn' : '', onClick: () => goTo('Driver Dispatch & Allocation') },
        { label: 'Available Drivers', value: supply, onClick: () => goTo('Driver Monitoring') },
        { label: 'Shortage Zones', value: rows.filter(r => r.status === 'Shortage').length, tone: rows.some(r => r.status === 'Shortage') ? 'bad' : '' },
        { label: 'Surplus Zones', value: rows.filter(r => r.status === 'Surplus').length },
        { label: 'Supply Gap', value: supply - demand >= 0 ? `+${supply - demand}` : supply - demand, note: 'Drivers minus requests' }
      ]} />

      {suggestions.length > 0 && (
        <Panel title="Suggested Actions" text="Based on the live gap in each zone">
          <ul className="om-suggest">{suggestions.map(s => <li key={s}>{s}</li>)}</ul>
        </Panel>
      )}

      <Panel title="Zone Availability" text="Current requests and available drivers by zone">
      <div className="om-cards">
        {rows.map(r => (
          <div key={r.zone.id} className={`om-card kpi-${r.status === 'Shortage' ? 'red' : r.status === 'Surplus' ? 'green' : 'orange'} ${r.status === 'Shortage' ? 'bad' : r.status === 'Surplus' ? 'good' : 'warn'}`}>
            <div className="ops-row" style={{ justifyContent: 'space-between' }}><h4>{r.zone.name}</h4><Badge value={r.status} /></div>
            <small>Waiting requests: <strong>{r.demand}</strong> · Available drivers: <strong>{r.supply}</strong></small>
            <div className={`om-bar ${r.status === 'Shortage' ? 'bad' : ''}`} aria-label="Supply compared with demand"><i style={{ width: `${r.demand ? Math.min(100, (r.supply / r.demand) * 100) : 100}%` }} /></div>
            <small>Usually about {expectedDemand(r.zone.id, now)} requests in this time slot ({SLOTS[slot]} h)</small>
          </div>
        ))}
      </div>

      </Panel>
      <div className="ops-grid">
        <Panel title="Demand vs Supply by Zone" text="Live">
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9edf3" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={30} />
                <Tooltip cursor={false} labelFormatter={() => ""} /><Legend />
                <Bar dataKey="Demand" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Supply" fill="#0f9f6e" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Demand Heatmap" text="Typical requests by zone and time of day (sample history). Outlined = now.">
          <div className="table-wrapper">
            <table className="om-heat">
              <thead><tr><th>Zone</th>{SLOTS.map(s => <th key={s}>{s} h</th>)}</tr></thead>
              <tbody>
                {ZONES.map(z => (
                  <tr key={z.id}>
                    <td>{z.name}</td>
                    {DEMAND_HISTORY[z.id].map((v, i) => (
                      <td key={SLOTS[i]} className={i === slot ? 'now' : ''} style={{ background: `rgba(18, 150, 168, ${0.12 + (v / max) * 0.7})` }}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
