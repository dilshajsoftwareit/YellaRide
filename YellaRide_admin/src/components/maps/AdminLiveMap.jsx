import React, { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  CircleMarker,
  Circle,
  Polyline,
  Popup,
  useMap
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Maximize2, X, Search, Radio, MapPin } from 'lucide-react';
import {
  CITY_CENTER,
  OPEN,
  placeOf,
  hasDriver,
  areaOf,
  availabilityOf,
  currentRideOf
} from '../../pages/operations/opsLogic';
import { ZONES, SEED_SOS, zoneOfPlace } from '../../data/opsModules';
import { initialDrivers, initialRideRecords } from '../../data/demoData';
import './AdminLiveMap.css';

const OPS_STORE_PREFIX = 'yellaride_ops_clean_';
const STATUS_COLORS = {
  Available: '#16a34a',
  Busy: '#2563eb',
  Break: '#d97706',
  Offline: '#64748b'
};

function loadLiveOpsData() {
  let rideRecords = initialRideRecords;
  let drivers = initialDrivers;
  try {
    const storedRides = JSON.parse(localStorage.getItem(`${OPS_STORE_PREFIX}rides`) || 'null');
    if (Array.isArray(storedRides) && storedRides.length) rideRecords = storedRides;
    const storedDrivers = JSON.parse(localStorage.getItem(`${OPS_STORE_PREFIX}drivers`) || 'null');
    if (Array.isArray(storedDrivers) && storedDrivers.length) drivers = storedDrivers;
  } catch {
    // fallback to seed demo data
  }
  return {
    rideRecords,
    drivers,
    ops: { duty: {}, vehicleIssues: {} },
    sos: SEED_SOS
  };
}

const hashCode = text =>
  [...String(text)].reduce((total, ch) => (total * 31 + ch.charCodeAt(0)) % 997, 7);

const createDriverIcon = (availability, selected, compact = false) => {
  const color = STATUS_COLORS[availability] || '#64748b';
  const size = compact ? 24 : selected ? 40 : 32;
  const svgSize = compact ? 13 : 19;
  return L.divIcon({
    className: 'alm-driver-marker',
    html: `<div style="background:${color};width:${size}px;height:${size}px;border-radius:50%;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:grid;place-items:center;color:#ffffff"><svg width="${svgSize}" height="${svgSize}" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
};

function FlyTo({ target }) {
  const map = useMap();
  const [lat, lng] = target || [];
  useEffect(() => {
    if (lat !== undefined && lng !== undefined) {
      map.setView([lat, lng], 14, { animate: true });
    }
  }, [map, lat, lng]);
  return null;
}

function ResizeMap() {
  const map = useMap();
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 180);
    return () => clearTimeout(timer);
  }, [map]);
  return null;
}

function useLiveMapEntities(now) {
  return useMemo(() => {
    const { rideRecords, drivers, ops, sos } = loadLiveOpsData();
    const openRides = rideRecords.filter(OPEN);

    const positionOfRide = (ride, index) => {
      const from = placeOf(ride.pickup);
      const to = placeOf(ride.drop);
      const progress = ride.status === 'Ongoing' ? ((now / 240000) + index * 0.23) % 1 : 0;
      return [
        from[0] + (to[0] - from[0]) * progress,
        from[1] + (to[1] - from[1]) * progress
      ];
    };

    const driverItems = drivers
      .filter(d => d.status === 'Approved')
      .map(driver => {
        const ride = currentRideOf(driver, rideRecords, drivers);
        const availability = availabilityOf(driver, rideRecords, drivers, ops);
        const idx = ride ? openRides.findIndex(r => r.id === ride.id) : -1;
        const base = placeOf(areaOf(driver));
        const pos =
          ride && ride.status === 'Ongoing'
            ? positionOfRide(ride, idx)
            : [
                base[0] + ((hashCode(driver.id) % 20) - 10) / 2500,
                base[1] + ((hashCode(`${driver.id}x`) % 20) - 10) / 2500
              ];
        return {
          kind: 'driver',
          id: driver.id,
          driver,
          ride,
          availability,
          pos,
          zoneId: zoneOfPlace(areaOf(driver))
        };
      });

    const rideItems = openRides.map((ride, index) => ({
      kind: 'ride',
      id: ride.id,
      ride,
      pos: positionOfRide(ride, index),
      zoneId: zoneOfPlace(ride.pickup)
    }));

    const sosItems = sos.filter(s => s.status !== 'Resolved' && s.position);

    return { driverItems, rideItems, sosItems };
  }, [now]);
}

export function AdminLiveMapPreview({ onExpand }) {
  const [now, setNow] = useState(() => Date.now());
  const { driverItems, rideItems, sosItems } = useLiveMapEntities(now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="alm-preview-wrap">
      <MapContainer
        center={CITY_CENTER}
        zoom={12}
        scrollWheelZoom={false}
        zoomControl={true}
        className="alm-preview-map"
      >
        <ResizeMap />
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {rideItems.map(item => (
          <CircleMarker
            key={item.id}
            center={item.pos}
            radius={8}
            pathOptions={{
              color: '#ffffff',
              fillColor: hasDriver(item.ride) ? '#2563eb' : '#d97706',
              fillOpacity: 1,
              weight: 2.5
            }}
          >
            <Popup>
              <strong>{item.ride.id}</strong>
              <br />
              {item.ride.pickup} → {item.ride.drop}
              <br />
              {hasDriver(item.ride) ? `Driver: ${item.ride.driver}` : 'Waiting for driver'}
            </Popup>
          </CircleMarker>
        ))}

        {driverItems.map(item => (
          <Marker
            key={item.id}
            position={item.pos}
            icon={createDriverIcon(item.availability, false, true)}
          >
            <Popup>
              <strong>{item.driver.name}</strong>
              <br />
              {item.driver.vehicle} · {item.availability}
            </Popup>
          </Marker>
        ))}

        {sosItems.map(s => (
          <CircleMarker
            key={s.id}
            center={s.position}
            radius={11}
            pathOptions={{ color: '#ffffff', fillColor: '#dc2626', fillOpacity: 0.95, weight: 3 }}
          >
            <Popup>
              <strong>{s.id} · SOS</strong>
              <br />
              {s.location}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>

      <div className="alm-preview-badge">
        <span className="alm-live-dot" />
        <span>Visakhapatnam Live</span>
        <strong>{rideItems.length} Rides · {driverItems.length} Drivers</strong>
      </div>

      <button
        type="button"
        className="alm-preview-expand"
        onClick={onExpand}
        title="Expand Live Operations Map"
      >
        <Maximize2 size={14} />
        <span>Open Live Map</span>
      </button>
    </div>
  );
}

export function AdminLiveMapModal({ open, onClose }) {
  const [now, setNow] = useState(() => Date.now());
  const [layers, setLayers] = useState({
    drivers: true,
    rides: true,
    pins: true,
    sos: true,
    zones: false
  });
  const [vehicle, setVehicle] = useState('All');
  const [zone, setZone] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const { driverItems: allDrivers, rideItems: allRides, sosItems } = useLiveMapEntities(now);

  useEffect(() => {
    if (!open) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 4000);
    const onKeyDown = e => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const term = search.trim().toLowerCase();
  const matchesVehicle = v =>
    vehicle === 'All' || v === vehicle || (vehicle === 'Cab' && v === 'Car');

  const driverItems = allDrivers.filter(
    item =>
      matchesVehicle(item.driver.vehicle) &&
      (zone === 'All' || item.zoneId === zone) &&
      [item.driver.name, item.driver.id].some(val => val.toLowerCase().includes(term))
  );

  const rideItems = allRides.filter(
    item =>
      matchesVehicle(item.ride.vehicle) &&
      (zone === 'All' || item.zoneId === zone) &&
      [item.ride.id, item.ride.passenger, item.ride.driver].some(val =>
        String(val).toLowerCase().includes(term)
      )
  );

  const picked = [...driverItems, ...rideItems].find(
    item => `${item.kind}-${item.id}` === selected
  );
  const selectedZone = ZONES.find(z => z.id === zone);
  const toggleLayer = key => setLayers(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <div
      className="alm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Live Operations Map"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="alm-modal">
        <div className="alm-modal-head">
          <div className="alm-modal-title">
            <span className="alm-modal-icon">
              <MapPin size={19} />
            </span>
            <div>
              <h2>Live Operations Map</h2>
              <p>
                <Radio size={13} /> Live view-only city monitor · Visakhapatnam ·{' '}
                {new Date(now).toLocaleTimeString('en-IN')}
              </p>
            </div>
          </div>

          <button type="button" className="alm-close-btn" onClick={onClose} aria-label="Close live map">
            <X size={19} />
          </button>
        </div>

        <div className="alm-stats-row">
          <div className="alm-stat-chip blue">
            <span>Drivers on Map</span>
            <strong>{driverItems.length}</strong>
          </div>
          <div className="alm-stat-chip green">
            <span>Available</span>
            <strong>{driverItems.filter(x => x.availability === 'Available').length}</strong>
          </div>
          <div className="alm-stat-chip indigo">
            <span>Busy</span>
            <strong>{driverItems.filter(x => x.availability === 'Busy').length}</strong>
          </div>
          <div className="alm-stat-chip orange">
            <span>Open Rides</span>
            <strong>{rideItems.length}</strong>
          </div>
          <div className="alm-stat-chip red">
            <span>Active SOS</span>
            <strong>{sosItems.length}</strong>
          </div>
        </div>

        <div className="alm-toolbar">
          <label className="alm-search">
            <Search size={15} />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search driver, ride or passenger..."
            />
          </label>

          <select
            className="alm-select"
            aria-label="Vehicle filter"
            value={vehicle}
            onChange={e => setVehicle(e.target.value)}
          >
            <option value="All">All Vehicles</option>
            <option value="Bike">Bike</option>
            <option value="Auto">Auto</option>
            <option value="Cab">Cab</option>
          </select>

          <select
            className="alm-select"
            aria-label="Zone filter"
            value={zone}
            onChange={e => setZone(e.target.value)}
          >
            <option value="All">All Zones</option>
            {ZONES.map(z => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>

          <div className="alm-layers">
            {[
              ['drivers', 'Drivers'],
              ['rides', 'Rides'],
              ['pins', 'Pickup / Drop'],
              ['sos', 'SOS'],
              ['zones', 'Zones']
            ].map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={() => toggleLayer(key)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="alm-modal-body">
          <div className="alm-map-stage">
            <MapContainer
              center={CITY_CENTER}
              zoom={12}
              scrollWheelZoom={true}
              style={{ height: '100%', width: '100%' }}
            >
              <ResizeMap />
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FlyTo target={selectedZone ? selectedZone.pos : picked?.pos} />

              {layers.zones &&
                ZONES.map(z => (
                  <Circle
                    key={z.id}
                    center={z.pos}
                    radius={z.radiusM}
                    pathOptions={{ color: '#0a7c8c', weight: 1.5, fillOpacity: 0.08 }}
                  >
                    <Popup>{z.name}</Popup>
                  </Circle>
                ))}

              {layers.pins &&
                rideItems.map(item => (
                  <React.Fragment key={`${item.id}-pins`}>
                    <CircleMarker
                      center={placeOf(item.ride.pickup)}
                      radius={5}
                      pathOptions={{ color: '#fff', fillColor: '#2563eb', fillOpacity: 1, weight: 2 }}
                    >
                      <Popup>Pickup: {item.ride.pickup}</Popup>
                    </CircleMarker>
                    <CircleMarker
                      center={placeOf(item.ride.drop)}
                      radius={5}
                      pathOptions={{ color: '#fff', fillColor: '#111827', fillOpacity: 1, weight: 2 }}
                    >
                      <Popup>Drop: {item.ride.drop}</Popup>
                    </CircleMarker>
                    {selected === `ride-${item.id}` && (
                      <Polyline
                        positions={[placeOf(item.ride.pickup), placeOf(item.ride.drop)]}
                        pathOptions={{ color: '#2563eb', dashArray: '6 8', weight: 3 }}
                      />
                    )}
                  </React.Fragment>
                ))}

              {layers.rides &&
                rideItems.map(item => (
                  <CircleMarker
                    key={item.id}
                    center={item.pos}
                    radius={selected === `ride-${item.id}` ? 13 : 10}
                    pathOptions={{
                      color: '#ffffff',
                      fillColor: hasDriver(item.ride) ? '#2563eb' : '#d97706',
                      fillOpacity: 1,
                      weight: 3
                    }}
                    eventHandlers={{ click: () => setSelected(`ride-${item.id}`) }}
                  >
                    <Popup>
                      <strong>{item.ride.id}</strong>
                      <br />
                      {item.ride.pickup} → {item.ride.drop}
                      <br />
                      {hasDriver(item.ride) ? `Driver: ${item.ride.driver}` : 'Waiting for a driver'}
                    </Popup>
                  </CircleMarker>
                ))}

              {layers.drivers &&
                driverItems.map(item => (
                  <Marker
                    key={item.id}
                    position={item.pos}
                    icon={createDriverIcon(item.availability, selected === `driver-${item.id}`)}
                    eventHandlers={{ click: () => setSelected(`driver-${item.id}`) }}
                  >
                    <Popup>
                      <strong>{item.driver.name}</strong>
                      <br />
                      {item.driver.vehicle} · {item.availability}
                      {item.ride ? (
                        <>
                          <br />
                          Ride {item.ride.id}
                        </>
                      ) : null}
                    </Popup>
                  </Marker>
                ))}

              {layers.sos &&
                sosItems.map(s => (
                  <CircleMarker
                    key={s.id}
                    center={s.position}
                    radius={14}
                    pathOptions={{ color: '#ffffff', fillColor: '#dc2626', fillOpacity: 0.95, weight: 4 }}
                  >
                    <Popup>
                      <strong>{s.id} · SOS</strong>
                      <br />
                      {s.location}
                      <br />
                      Ride {s.rideId}
                    </Popup>
                  </CircleMarker>
                ))}
            </MapContainer>

            <div className="alm-legend">
              {Object.entries(STATUS_COLORS).map(([label, color]) => (
                <span key={label}>
                  <i style={{ background: color }} />
                  {label}
                </span>
              ))}
              <span>
                <i style={{ background: '#d97706' }} />
                Waiting Ride
              </span>
              <span>
                <i style={{ background: '#dc2626' }} />
                SOS
              </span>
            </div>
          </div>

          <aside className="alm-side-panel">
            <div className="alm-side-head">
              <h3>Live Activity Feed</h3>
              <span>{picked ? 'Selected marker' : 'Click a marker or row'}</span>
            </div>

            {picked?.kind === 'ride' && (
              <div className="alm-detail-box">
                <div>
                  <small>Ride ID</small>
                  <strong>{picked.ride.id}</strong>
                </div>
                <div>
                  <small>Status</small>
                  <strong>{picked.ride.status}</strong>
                </div>
                <div>
                  <small>Passenger</small>
                  <strong>{picked.ride.passenger}</strong>
                </div>
                <div>
                  <small>Driver</small>
                  <strong>{picked.ride.driver || 'Not Assigned'}</strong>
                </div>
                <div className="wide">
                  <small>Route</small>
                  <strong>
                    {picked.ride.pickup} → {picked.ride.drop}
                  </strong>
                </div>
              </div>
            )}

            {picked?.kind === 'driver' && (
              <div className="alm-detail-box">
                <div>
                  <small>Driver</small>
                  <strong>{picked.driver.name}</strong>
                </div>
                <div>
                  <small>Status</small>
                  <strong>{picked.availability}</strong>
                </div>
                <div>
                  <small>Vehicle</small>
                  <strong>{picked.driver.vehicle}</strong>
                </div>
                <div>
                  <small>Area</small>
                  <strong>{areaOf(picked.driver)}</strong>
                </div>
                <div className="wide">
                  <small>Current Ride</small>
                  <strong>{picked.ride ? picked.ride.id : 'Idle / Ready'}</strong>
                </div>
              </div>
            )}

            <ul className="alm-feed-list">
              {rideItems.map(item => (
                <li
                  key={`r-${item.id}`}
                  className={selected === `ride-${item.id}` ? 'selected' : ''}
                >
                  <button type="button" onClick={() => setSelected(`ride-${item.id}`)}>
                    <div>
                      <strong>{item.ride.id}</strong>
                      <small>
                        {item.ride.pickup} → {item.ride.drop}
                      </small>
                    </div>
                    <span className={`alm-pill ${item.ride.status.toLowerCase()}`}>
                      {item.ride.status}
                    </span>
                  </button>
                </li>
              ))}

              {driverItems.map(item => (
                <li
                  key={`d-${item.id}`}
                  className={selected === `driver-${item.id}` ? 'selected' : ''}
                >
                  <button type="button" onClick={() => setSelected(`driver-${item.id}`)}>
                    <div>
                      <strong>{item.driver.name}</strong>
                      <small>
                        {item.driver.vehicle} · {areaOf(item.driver)}
                      </small>
                    </div>
                    <span className={`alm-pill ${item.availability.toLowerCase()}`}>
                      {item.availability}
                    </span>
                  </button>
                </li>
              ))}

              {!rideItems.length && !driverItems.length && (
                <li className="alm-empty">No live drivers or rides match these filters.</li>
              )}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
