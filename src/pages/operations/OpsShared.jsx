import { kpiTone } from '../../config/kpiTone';
import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline, useMap } from 'react-leaflet';
import { Search } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import { CITY_CENTER, OPEN, placeOf, hasDriver, driverIdOf, whyNotAssignable, rupees, duration, rideTime, formatTime } from './opsLogic';

const currentTimestamp = () => Date.now();

export function PageTitle({ title, text, children }) {
  return (
    <div className="welcome-row">
      <div><h2>{title}</h2><p>{text}</p></div>
      <div className="ops-row">{children}</div>
    </div>
  );
}

function metricTone(label) {
  if (/sos|reject|cancel|delay|shortage|critical|urgent|expired/i.test(label)) return 'bad';
  if (/available|verified|completed|resolved|on time|surplus/i.test(label)) return 'good';
  if (/pending|waiting|busy|arriving|open ticket/i.test(label)) return 'warn';
  if (/ongoing|in progress|open rides/i.test(label)) return 'progress';
  return '';
}

export function Stats({ items }) {
  return (
    <div className="ops-stats">
      {items.map(item => (
        <button
          key={item.label}
          type="button"
          className={`stat-card ops-stat ${item.tone || metricTone(item.label)} kpi-${kpiTone(item.label)}`}
          onClick={item.onClick}
          disabled={!item.onClick}
        >
          <span className="stat-title">{item.label}</span>
          <h2>{item.value}</h2>
          {item.note && <span className="stat-note">{item.note}</span>}
        </button>
      ))}
    </div>
  );
}

export function Panel({ title, text, actions, children }) {
  return (
    <section className="panel ops-panel">
      <div className="panel-heading ops-panel-heading">
        <div><h3>{title}</h3>{text && <p>{text}</p>}</div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export const Badge = ({ value }) => (
  <span className={`ops-badge ${String(value).toLowerCase().replace(/\s+/g, '-')}`}>{value}</span>
);

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="search-box driver-search">
      <Search size={18} />
      <input type="text" value={value} placeholder={placeholder} aria-label={placeholder} onChange={e => onChange(e.target.value)} />
    </div>
  );
}

export function Filter({ label, value, onChange, options }) {
  return (
    <select className="chart-select" aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value="All">All {label}</option>
      {options.map(option => <option key={option}>{option}</option>)}
    </select>
  );
}

export function Table({ headers, rows, empty }) {
  return (
    <div className="table-wrapper">
      <table>
        <thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows : <tr><td colSpan={headers.length} className="empty-drivers">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export const ViewButton = ({ onClick, children = 'View' }) => (
  <button type="button" className="driver-action view-action" onClick={onClick}>{children}</button>
);

function Recenter({ center }) {
  const map = useMap();
  const [lat, lng] = center || [];
  useEffect(() => {
    if (lat !== undefined) map.setView([lat, lng], 14);
  }, [map, lat, lng]);
  return null;
}

// Driver positions are simulated along a straight line until real GPS is connected.
export function RideMap({ rides, now, selectedId, onSelect, height = 420 }) {
  const open = rides.filter(OPEN);
  const selected = open.find(r => r.id === selectedId);
  return (
    <div className="ops-map" style={{ height }}>
      <MapContainer center={CITY_CENTER} zoom={12} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recenter center={selected ? placeOf(selected.pickup) : null} />
        {open.map((ride, index) => {
          const from = placeOf(ride.pickup);
          const to = placeOf(ride.drop);
          const progress = ride.status === 'Ongoing' ? ((now / 240000) + index * 0.23) % 1 : 0;
          const position = [from[0] + (to[0] - from[0]) * progress, from[1] + (to[1] - from[1]) * progress];
          const color = ride.status === 'Ongoing' ? '#2563eb' : '#f59e0b';
          const active = ride.id === selectedId;
          return [
            active && <Polyline key={`${ride.id}-line`} positions={[from, to]} pathOptions={{ color: '#475569', dashArray: '6 8', weight: 3 }} />,
            active && <CircleMarker key={`${ride.id}-drop`} center={to} radius={8} pathOptions={{ color: '#fff', fillColor: '#dc2626', fillOpacity: 1, weight: 3 }}><Popup>Drop: {ride.drop}</Popup></CircleMarker>,
            <CircleMarker
              key={ride.id}
              center={position}
              radius={active ? 12 : 9}
              pathOptions={{ color: '#fff', fillColor: color, fillOpacity: 1, weight: 3 }}
              eventHandlers={{ click: () => onSelect?.(ride.id) }}
            >
              <Popup>
                <strong>{ride.id}</strong><br />
                {hasDriver(ride) ? `Driver: ${ride.driver}` : `Waiting at ${ride.pickup}`}<br />
                Passenger: {ride.passenger}
              </Popup>
            </CircleMarker>
          ];
        })}
      </MapContainer>
      <div className="ops-map-legend">
        <span><i style={{ background: '#2563eb' }} />Ongoing</span>
        <span><i style={{ background: '#f59e0b' }} />Waiting / not started</span>
        <span>Simulated positions</span>
      </div>
    </div>
  );
}

// Ride details with all actions. Used by every Operations page.
export function RideModal({ rideId, onClose, now, data }) {
  const { rideRecords, setRideRecords, drivers, rideHistory, addRideHistory, ops } = data;
  const [driverId, setDriverId] = useState('');
  const [reason, setReason] = useState('');
  const [cancelledBy, setCancelledBy] = useState('Passenger');
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState('');
  const ride = rideRecords.find(r => r.id === rideId);

  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!ride) return null;

  const update = (changes, action, success) => {
    setRideRecords(previous => previous.map(r => (r.id === ride.id ? { ...r, ...changes } : r)));
    addRideHistory(ride.id, action);
    setMessage(success);
  };

  const assign = () => {
    const driver = drivers.find(d => d.id === driverId);
    if (!driver) return;
    const problem = whyNotAssignable(driver, ride, rideRecords, drivers, ops);
    if (problem) { setMessage(`Cannot assign ${driver.name}: ${problem}.`); return; }
    update(
      { driver: driver.name, driverId: driver.id, driverPhone: driver.phone },
      hasDriver(ride) ? `Driver reassigned: ${ride.driver} → ${driver.name}` : `Driver assigned: ${driver.name}`,
      `${driver.name} assigned.`
    );
    setDriverId('');
  };

  const start = () => {
    const driver = drivers.find(d => d.id === driverIdOf(ride, drivers));
    if (!driver || driver.status !== 'Approved') { setMessage('Assign an approved driver before starting this ride.'); return; }
    if (rideRecords.some(r => r.id !== ride.id && r.status === 'Ongoing' && driverIdOf(r, drivers) === driver.id)) {
      setMessage('This driver is already on another ongoing ride.'); return;
    }
    update({ status: 'Ongoing' }, 'Status changed: Pending → Ongoing', 'Ride started.');
  };

  const cancel = () => {
    update(
      { status: 'Cancelled', cancellationReason: reason.trim(), cancelledBy, cancelledAt: currentTimestamp() },
      `Ride cancelled (${cancelledBy}): ${reason.trim()}`,
      'Ride cancelled.'
    );
    setConfirming(false);
  };

  const details = [
    ['Passenger', ride.passenger], ['Passenger phone', ride.passengerPhone || 'Not available'],
    ['Driver', ride.driver || 'Not Assigned'], ['Driver phone', ride.driverPhone || 'Not available'],
    ['Pickup', ride.pickup], ['Drop', ride.drop],
    ['Vehicle', ride.vehicle], ['Fare', rupees(ride.fare)],
    ['Payment method', ride.payment || 'Not available'], ['Booked', `${ride.date}, ${ride.time}`],
    ...(OPEN(ride) ? [['Time since booking', duration(now - rideTime(ride))]] : []),
    ...(ride.status === 'Cancelled' ? [['Cancelled by', ride.cancelledBy || 'Not recorded'], ['Reason', ride.cancellationReason || 'Not recorded']] : [])
  ];
  const history = rideHistory?.[ride.id] || [];

  return (
    <div className="driver-profile-overlay ops-overlay" onClick={onClose}>
      <div className="driver-profile-modal ops-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <div className="driver-profile-header">
          <div><h2>Ride {ride.id}</h2><Badge value={ride.status} /></div>
          <button type="button" className="driver-profile-close" aria-label="Close" onClick={onClose}>×</button>
        </div>

        <div className="driver-profile-section">
          <div className="driver-profile-grid">
            {details.map(([label, value]) => <div key={label}><label>{label}</label><strong>{value}</strong></div>)}
          </div>
        </div>

        {message && <p className="ops-message" role="status">{message}</p>}

        {OPEN(ride) && (
          <div className="driver-profile-section">
            <h3>{hasDriver(ride) ? 'Reassign driver' : 'Assign driver'}</h3>
            <div className="ops-row">
              <select className="chart-select ops-grow" aria-label="Choose driver" value={driverId} onChange={e => setDriverId(e.target.value)}>
                <option value="">Choose a driver</option>
                {drivers.map(d => {
                  const problem = whyNotAssignable(d, ride, rideRecords, drivers, ops);
                  return <option key={d.id} value={d.id} disabled={Boolean(problem)}>{d.name} ({d.vehicle}){problem ? ` - ${problem}` : ''}</option>;
                })}
              </select>
              <button type="button" className="driver-action approve-action" disabled={!driverId} onClick={assign}>Save driver</button>
            </div>

            <h3>Ride status</h3>
            <div className="ops-row">
              {ride.status === 'Pending' && <button type="button" className="driver-action approve-action" disabled={!hasDriver(ride)} onClick={start}>Start ride</button>}
              {ride.status === 'Ongoing' && <button type="button" className="driver-action approve-action" onClick={() => update({ status: 'Completed' }, 'Status changed: Ongoing → Completed', 'Ride completed.')}>Mark completed</button>}
              {!hasDriver(ride) && <span className="ops-muted">Assign a driver before starting.</span>}
            </div>

            <h3>Cancel ride</h3>
            <div className="ops-row">
              <select className="chart-select" aria-label="Cancelled by" value={cancelledBy} onChange={e => setCancelledBy(e.target.value)}>
                {['Passenger', 'Driver', 'System', 'Operations'].map(x => <option key={x}>{x}</option>)}
              </select>
              <input className="ops-input ops-grow" aria-label="Cancellation reason" placeholder="Reason for cancelling" value={reason} onChange={e => { setReason(e.target.value); setConfirming(false); }} />
              {confirming
                ? <button type="button" className="driver-action block-action" onClick={cancel}>Confirm cancel</button>
                : <button type="button" className="driver-action block-action" disabled={!reason.trim()} onClick={() => setConfirming(true)}>Cancel ride</button>}
            </div>
          </div>
        )}

        <div className="driver-profile-section">
          <h3>Ride timeline</h3>
          {history.length
            ? <ul className="ops-list">{history.map((h, i) => <li key={`${h.at}-${i}`}><span>{h.action}</span><small>{h.date}</small></li>)}</ul>
            : <p className="ops-muted">No actions recorded for this ride yet.</p>}
        </div>
      </div>
    </div>
  );
}


// ---- Pop-ups and small blocks used by the newer modules (merged from OmShared.jsx) ----
// Pop-up used by the new modules. Same look as the ride pop-up.
export function Modal({ title, badge, onClose, children }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="driver-profile-overlay ops-overlay" onClick={onClose}>
      <div className="driver-profile-modal ops-modal" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="driver-profile-header">
          <div><h2>{title}</h2>{badge && <Badge value={badge} />}</div>
          <button type="button" className="driver-profile-close" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Section = ({ title, children }) => (
  <div className="driver-profile-section">{title && <h3>{title}</h3>}{children}</div>
);

export const Facts = ({ items }) => (
  <div className="om-kv">{items.map(([label, value]) => <div key={label}><label>{label}</label><strong>{value || '—'}</strong></div>)}</div>
);

export const Timeline = ({ items }) => (
  items?.length
    ? <ul className="om-timeline">{items.map((t, i) => <li key={`${t.at}-${i}`}>{t.text}<small>{t.by} · {formatTime(t.at)}</small></li>)}</ul>
    : <p className="ops-muted">Nothing recorded yet.</p>
);

const callLink = phone => (phone && phone !== 'N/A' ? `tel:${phone}` : undefined);

// A "Call" button that opens the phone dialler. BACKEND: replace with the masked-call API.
export function CallButton({ phone, label }) {
  const href = callLink(phone);
  return href
    ? <a className="driver-action view-action" href={href} style={{ textDecoration: 'none' }}>{label || `Call ${phone}`}</a>
    : <button type="button" className="driver-action" disabled>{label ? `${label} (no number)` : 'No number'}</button>;
}
