import './LiveMap.css';
import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, CircleMarker, Circle, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PageTitle, Stats, Panel, Badge, Filter, SearchBox, ViewButton } from './OpsShared';
import { CITY_CENTER, OPEN, placeOf, hasDriver, areaOf, availabilityOf, currentRideOf } from './opsLogic';
import { ZONES, zoneOfPlace } from '../../data/opsModules';

const COLORS = { Available: '#16a34a', Busy: '#2563eb', Break: '#d97706', Offline: '#64748b' };
const driverIcon = (availability, selected) => {
  const color = COLORS[availability] || '#64748b';
  const size = selected ? 43 : 35;
  return L.divIcon({
    className: 'yr-driver-person-marker',
    html: `<div style="background:${color};width:${size}px;height:${size}px;border-radius:50%;border:3px solid white;box-shadow:0 2px 9px #0005;display:grid;place-items:center;color:white"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg></div>`,
    iconSize: [size, size], iconAnchor: [size / 2, size / 2]
  });
};
function FlyTo({ target }) {
  const map = useMap();
  const [lat, lng] = target || [];
  useEffect(() => { if (lat !== undefined) map.setView([lat, lng], 14); }, [map, lat, lng]);
  return null;
}
const hash = text => [...String(text)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 997, 7);

export default function LiveMap({ data, now, openRide }) {
  const { rideRecords, drivers, ops, sos } = data;
  const [layers, setLayers] = useState({ drivers: true, rides: true, pins: true, sos: true, zones: false });
  const [vehicle, setVehicle] = useState('All');
  const [zone, setZone] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const term = search.trim().toLowerCase();
  const open = rideRecords.filter(OPEN);
  const positionOfRide = (ride, index) => {
    const from = placeOf(ride.pickup); const to = placeOf(ride.drop);
    const p = ride.status === 'Ongoing' ? ((now / 240000) + index * 0.23) % 1 : 0;
    return [from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p];
  };
  // Driver positions are simulated until a real GPS feed is connected.
  const driverItems = drivers.filter(d => d.status === 'Approved').map(d => {
    const ride = currentRideOf(d, rideRecords, drivers);
    const availability = availabilityOf(d, rideRecords, drivers, ops);
    const index = ride ? open.findIndex(r => r.id === ride.id) : -1;
    const base = placeOf(areaOf(d));
    const pos = ride && ride.status === 'Ongoing' ? positionOfRide(ride, index) : [base[0] + ((hash(d.id) % 20) - 10) / 2500, base[1] + ((hash(d.id + 'x') % 20) - 10) / 2500];
    return { kind: 'driver', id: d.id, driver: d, ride, availability, pos, zoneId: zoneOfPlace(areaOf(d)) };
  }).filter(x => (vehicle === 'All' || x.driver.vehicle === vehicle) && (zone === 'All' || x.zoneId === zone) && [x.driver.name, x.driver.id].some(v => v.toLowerCase().includes(term)));
  const rideItems = open.map((ride, index) => ({ kind: 'ride', id: ride.id, ride, pos: positionOfRide(ride, index), zoneId: zoneOfPlace(ride.pickup) }))
    .filter(x => (vehicle === 'All' || x.ride.vehicle === vehicle) && (zone === 'All' || x.zoneId === zone) && [x.ride.id, x.ride.passenger, x.ride.driver].some(v => String(v).toLowerCase().includes(term)));
  const sosItems = sos.filter(s => s.status !== 'Resolved' && s.position);
  const picked = [...driverItems, ...rideItems].find(x => `${x.kind}-${x.id}` === selected);
  const toggle = key => setLayers(previous => ({ ...previous, [key]: !previous[key] }));
  const zoneId = ZONES.find(z => z.id === zone);
  return (
    <>

     <PageTitle title="Live Map & Location Tracking" text="Track simulated driver locations and open rides across the city.">
        <span className="ops-muted">● Demo positions · {new Date(now).toLocaleTimeString('en-IN')}</span>
      </PageTitle>
      <Stats items={[
        { label: 'Drivers on Map', value: driverItems.length },
        { label: 'Available', value: driverItems.filter(x => x.availability === 'Available').length },
        { label: 'Busy', value: driverItems.filter(x => x.availability === 'Busy').length },
        { label: 'Open Rides', value: rideItems.length },
        { label: 'Active SOS', value: sosItems.length, tone: sosItems.length ? 'bad' : '' }
      ]} />
      <div className="driver-toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Search driver, ride or passenger" />
        <Filter label="Vehicles" value={vehicle} onChange={setVehicle} options={['Bike', 'Auto', 'Car']} />
        <select className="chart-select" aria-label="Zone" value={zone} onChange={e => setZone(e.target.value)}>
          <option value="All">All Zones</option>{ZONES.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
        <div className="om-layers">
          {[['drivers', 'Drivers'], ['rides', 'Rides'], ['pins', 'Pickup / drop'], ['sos', 'SOS'], ['zones', 'Zones']].map(([key, label]) => (
            <label key={key}><input type="checkbox" checked={layers[key]} onChange={() => toggle(key)} />{label}</label>
          ))}
        </div>
      </div>
      <div className="om-maplayout">
        <div className="om-mapbox" style={{ height: 640 }}>
          <MapContainer center={CITY_CENTER} zoom={12} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
            <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <FlyTo target={zoneId ? zoneId.pos : picked?.pos} />
            {layers.zones && ZONES.map(z => <Circle key={z.id} center={z.pos} radius={z.radiusM} pathOptions={{ color: '#0a7c8c', weight: 1, fillOpacity: 0.08 }}><Popup>{z.name}</Popup></Circle>)}
            {layers.pins && rideItems.map(x => [
              <CircleMarker key={`${x.id}-p`} center={placeOf(x.ride.pickup)} radius={5} pathOptions={{ color: '#fff', fillColor: '#2563eb', fillOpacity: 1, weight: 2 }}><Popup>Pickup: {x.ride.pickup}</Popup></CircleMarker>,
              <CircleMarker key={`${x.id}-d`} center={placeOf(x.ride.drop)} radius={5} pathOptions={{ color: '#fff', fillColor: '#111827', fillOpacity: 1, weight: 2 }}><Popup>Drop: {x.ride.drop}</Popup></CircleMarker>,
              selected === `ride-${x.id}` && <Polyline key={`${x.id}-l`} positions={[placeOf(x.ride.pickup), placeOf(x.ride.drop)]} pathOptions={{ color: '#475569', dashArray: '6 8', weight: 3 }} />
            ])}
            {layers.rides && rideItems.map(x => (
              <CircleMarker key={x.id} center={x.pos} radius={selected === `ride-${x.id}` ? 13 : 10}
                pathOptions={{ color: '#fff', fillColor: hasDriver(x.ride) ? '#2563eb' : '#d97706', fillOpacity: 1, weight: 3 }} eventHandlers={{ click: () => setSelected(`ride-${x.id}`) }}>
                <Popup><strong>{x.ride.id}</strong><br />{x.ride.pickup} → {x.ride.drop}<br />{hasDriver(x.ride) ? `Driver: ${x.ride.driver}` : 'Waiting for a driver'}</Popup>
              </CircleMarker>
            ))}
            {layers.drivers && driverItems.map(x => (
              <Marker key={x.id} position={x.pos} icon={driverIcon(x.availability, selected === `driver-${x.id}`)}
                eventHandlers={{ click: () => setSelected(`driver-${x.id}`) }}>
                <Popup><strong>{x.driver.name}</strong><br />{x.driver.vehicle} · {x.availability}{x.ride ? <><br />Ride {x.ride.id}</> : null}</Popup>
              </Marker>
            ))}
            {layers.sos && sosItems.map(s => (
              <CircleMarker key={s.id} center={s.position} radius={14} pathOptions={{ color: '#fff', fillColor: '#dc2626', fillOpacity: 0.95, weight: 4 }}>
                <Popup><strong>{s.id} · SOS</strong><br />{s.location}<br />Ride {s.rideId}</Popup>
              </CircleMarker>
            ))}
          </MapContainer>
          <div className="ops-map-legend">
            {Object.entries(COLORS).map(([name, color]) => <span key={name}><i style={{ background: color }} />{name}</span>)}
            <span><i style={{ background: '#d97706' }} />Ride waiting</span><span><i style={{ background: '#dc2626' }} />SOS</span><span>Simulated positions</span>
          </div>
        </div>
        <Panel title="Details" text={picked ? 'Selected item' : 'Click a marker or row'}>
          {picked?.kind === 'ride' && (
            <div className="om-kv" style={{ marginBottom: 14 }}>
              <div><label>Ride</label><strong>{picked.ride.id}</strong></div><div><label>Status</label><Badge value={picked.ride.status} /></div>
              <div><label>Passenger</label><strong>{picked.ride.passenger}</strong></div><div><label>Driver</label><strong>{picked.ride.driver || 'Not Assigned'}</strong></div>
              <div><label>Pickup</label><strong>{picked.ride.pickup}</strong></div><div><label>Drop</label><strong>{picked.ride.drop}</strong></div>
              <div className="wide"><ViewButton onClick={() => openRide(picked.ride.id)}>Open ride</ViewButton></div>
            </div>
          )}
          {picked?.kind === 'driver' && (
            <div className="om-kv" style={{ marginBottom: 14 }}>
              <div><label>Driver</label><strong>{picked.driver.name}</strong></div><div><label>Status</label><Badge value={picked.availability} /></div>
              <div><label>Vehicle</label><strong>{picked.driver.vehicle}</strong></div><div><label>Phone</label><strong>{picked.driver.phone}</strong></div>
              <div><label>Area</label><strong>{areaOf(picked.driver)}</strong></div>
              <div><label>Current ride</label>{picked.ride ? <ViewButton onClick={() => openRide(picked.ride.id)}>{picked.ride.id}</ViewButton> : <strong>None</strong>}</div>
            </div>
          )}
          <ul className="ops-list ops-scroll tall">
            {rideItems.map(x => <li key={`r-${x.id}`} className={selected === `ride-${x.id}` ? 'selected' : ''}><button type="button" className="ops-pick" onClick={() => setSelected(`ride-${x.id}`)}><strong>{x.ride.id}</strong><small>{x.ride.pickup} → {x.ride.drop}</small></button><Badge value={x.ride.status} /></li>)}
            {driverItems.map(x => <li key={`d-${x.id}`} className={selected === `driver-${x.id}` ? 'selected' : ''}><button type="button" className="ops-pick" onClick={() => setSelected(`driver-${x.id}`)}><strong>{x.driver.name}</strong><small>{x.driver.vehicle} · {areaOf(x.driver)}</small></button><Badge value={x.availability} /></li>)}
          </ul>
          {!rideItems.length && !driverItems.length && <p className="ops-muted">Nothing matches these filters.</p>}
        </Panel>
      </div>
    </>
  );
}
