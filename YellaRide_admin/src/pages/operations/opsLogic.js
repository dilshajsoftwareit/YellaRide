// Shared rules and sample data for the Operations pages.
import { useEffect, useState } from 'react';
import { ZONES, zoneOfPlace, DEMAND_HISTORY, SLOTS } from '../../data/opsModules';

// Sample coordinates. Replace with real GPS data from the backend.
export const PLACES = {
  'MVP Colony': [17.7416, 83.3366],
  'Visakhapatnam Airport': [17.7212, 83.2245],
  'Gajuwaka': [17.6868, 83.2185],
  'RTC Complex': [17.723, 83.307],
  'Beach Road': [17.714, 83.3237],
  'Dwaraka Nagar': [17.7285, 83.305],
  'Madhurawada': [17.818, 83.353],
  'NAD Junction': [17.743, 83.232],
  'Jagadamba': [17.7126, 83.3015],
  'Seethammadhara': [17.744, 83.313]
};
export const CITY_CENTER = [17.744, 83.29];
export const placeOf = name => PLACES[name] || CITY_CENTER;

// Sample values used only when a driver record has no area or vehicle number.
const SAMPLE_DRIVER_INFO = {
  'YD-1001': { area: 'MVP Colony', vehicleNumber: 'AP39 AA 0001' },
  'YD-1002': { area: 'Gajuwaka', vehicleNumber: 'AP39 AA 0002' },
  'YD-1003': { area: 'Beach Road', vehicleNumber: 'AP39 AA 0003' },
  'YD-1004': { area: 'Madhurawada', vehicleNumber: 'AP39 AA 0004' },
  'YD-1005': { area: 'Jagadamba', vehicleNumber: 'AP39 AA 0005' },
  'YD-1006': { area: 'MVP Colony', vehicleNumber: 'AP39 AA 0006' }
};
export const areaOf = d => d.area || SAMPLE_DRIVER_INFO[d.id]?.area || 'Not available';
export const vehicleNumberOf = d => d.vehicleNumber || SAMPLE_DRIVER_INFO[d.id]?.vehicleNumber || 'Not available';

export const OPEN = ride => ride.status === 'Pending' || ride.status === 'Ongoing';
export const hasDriver = ride => Boolean(ride.driver) && ride.driver !== 'Not Assigned';
export const isWaiting = ride => ride.status === 'Pending' && !hasDriver(ride);

export const driverIdOf = (ride, drivers) =>
  ride.driverId || drivers.find(d => d.name === ride.driver)?.id || '';

export const currentRideOf = (driver, rides, drivers) =>
  rides.find(r => r.status === 'Ongoing' && driverIdOf(r, drivers) === driver.id) ||
  rides.find(r => r.status === 'Pending' && driverIdOf(r, drivers) === driver.id) ||
  null;

// Availability shown on every Operations page.
export function availabilityOf(driver, rides, drivers, ops) {
  if (driver.status !== 'Approved') return driver.status === 'Blocked' ? 'Blocked' : 'Not Approved';
  if (currentRideOf(driver, rides, drivers)) return 'Busy';
  if (ops.vehicleIssues[driver.id]) return 'Offline';
  return ops.duty[driver.id] || 'Available';
}

// Returns an error message, or an empty string when the driver can take the ride.
export function whyNotAssignable(driver, ride, rides, drivers, ops) {
  if (!OPEN(ride)) return 'This ride is already closed.';
  if (driverIdOf(ride, drivers) === driver.id) return 'Current driver';
  const availability = availabilityOf(driver, rides, drivers, ops);
  if (availability !== 'Available') return availability;
  if (driver.vehicle !== ride.vehicle) return `Drives ${driver.vehicle}`;
  return '';
}

export const rideTime = ride => {
  if (ride.requestedAt) return ride.requestedAt;
  const t = new Date(`${ride.date} ${ride.time}`).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export function duration(ms) {
  const min = Math.max(0, Math.floor(ms / 60000));
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h ${min % 60} min`;
  return `${Math.floor(min / 1440)} days`;
}

export const rupees = n => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export const WAIT_LIMIT_MINUTES = 5;

export function buildAlerts(rides, drivers, ops, now) {
  const alerts = [];
  rides.filter(OPEN).forEach(ride => {
    if (isWaiting(ride)) {
      const late = now - rideTime(ride) > WAIT_LIMIT_MINUTES * 60000;
      alerts.push({ id: `wait-${ride.id}`, priority: late ? 'High' : 'Medium', type: 'Unassigned ride', text: `${ride.id}: ${ride.passenger} is waiting at ${ride.pickup}`, page: 'Driver Dispatch & Allocation', rideId: ride.id });
      const anyDriver = drivers.some(d => !whyNotAssignable(d, ride, rides, drivers, ops));
      if (!anyDriver) alerts.push({ id: `short-${ride.id}`, priority: 'Critical', type: 'Driver shortage', text: `No ${ride.vehicle} driver is available for ${ride.id}`, page: 'Driver Monitoring', rideId: ride.id });
    }
    const driver = drivers.find(d => d.id === driverIdOf(ride, drivers));
    if (driver && driver.status !== 'Approved')
      alerts.push({ id: `driver-${ride.id}-${driver.id}`, priority: 'Critical', type: 'Driver account', text: `${driver.name} is ${driver.status} but is on ride ${ride.id}`, page: 'Ride Management', rideId: ride.id });
  });
  rides.filter(r => r.status === 'Cancelled').forEach(r =>
    alerts.push({ id: `cancel-${r.id}`, priority: 'Low', type: 'Cancellation', text: `${r.id} was cancelled`, page: 'Cancellation Management', rideId: r.id }));
  Object.entries(ops.vehicleIssues).forEach(([driverId, issue]) =>
    alerts.push({ id: `vehicle-${driverId}-${issue.at}`, priority: 'Medium', type: 'Vehicle issue', text: `${drivers.find(d => d.id === driverId)?.name || driverId}: ${issue.text}`, page: 'Fleet & Vehicle Operations' }));
  const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  return alerts
    .map(a => ({ ...a, status: ops.alertStatus[a.id] || 'New' }))
    .sort((a, b) => rank[a.priority] - rank[b.priority]);
}

export function downloadCsv(name, rows) {
  if (!rows.length) return;
  const cell = value => {
    let text = String(value ?? '');
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const keys = Object.keys(rows[0]);
  const csv = [keys.map(cell).join(','), ...rows.map(r => keys.map(k => cell(r[k])).join(','))].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

// State that survives a page refresh.
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
  }, [key, value]);
  return [value, setValue];
}

// Current time, refreshed so timers and the map keep moving.
export function useNow(every = 2000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}


// ---- Delay, schedule, zone and alert helpers (merged from opsModulesLogic.js) ----


const MIN = 60 * 1000;

export const SEVERITY_RANK = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export function nextId(prefix, list, start) {
  const numbers = list.map(x => Number(String(x.id).replace(/\D/g, '')) || 0);
  return `${prefix}-${Math.max(start - 1, ...numbers) + 1}`;
}

export const formatTime = ms => new Date(ms).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function ago(ms, now) {
  const min = Math.max(0, Math.floor((now - ms) / MIN));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ${min % 60} min ago`;
  return `${Math.floor(min / 1440)} d ago`;
}

export function until(ms, now) {
  const min = Math.floor((ms - now) / MIN);
  if (min < 0) return `${Math.abs(min) < 60 ? Math.abs(min) + ' min' : Math.floor(Math.abs(min) / 60) + ' h'} overdue`;
  if (min < 60) return `in ${min} min`;
  if (min < 1440) return `in ${Math.floor(min / 60)} h ${min % 60} min`;
  return `in ${Math.floor(min / 1440)} d`;
}

const distanceKm = (a, b) => {
  const x = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(x, b[0] - a[0]) * 111;
};

// Rough trip time from the straight-line distance. BACKEND: use the routing engine's own estimate.
export function plannedMinutes(ride) {
  const km = distanceKm(placeOf(ride.pickup), placeOf(ride.drop)) * 1.3;
  return Math.max(8, Math.round((km / 22) * 60 + 5));
}

export const severityOfDelay = minutes => (minutes >= 30 ? 'Critical' : minutes >= 15 ? 'High' : 'Medium');

// Rides that are late. Needs the ride list, the ride history (for start times) and the current time.
export function buildDelays(rides, rideHistory, now) {
  const found = [];
  rides.filter(OPEN).forEach(ride => {
    if (isWaiting(ride)) {
      const minutes = Math.floor((now - rideTime(ride)) / MIN - WAIT_LIMIT_MINUTES);
      if (minutes > 0) found.push({ id: ride.id, rideId: ride.id, type: 'Late pickup', cause: 'No driver assigned', minutes });
    } else if (ride.status === 'Pending' && hasDriver(ride)) {
      const assigned = (rideHistory?.[ride.id] || []).find(h => /assigned|reassigned/i.test(h.action));
      const since = assigned?.at;
      if (since) {
        const minutes = Math.floor((now - since) / MIN - 10);
        if (minutes > 0) found.push({ id: ride.id, rideId: ride.id, type: 'Ride not started', cause: 'Driver assigned but has not started', minutes });
      }
    } else if (ride.status === 'Ongoing') {
      const started = (rideHistory?.[ride.id] || []).find(h => /Pending → Ongoing/.test(h.action));
      if (started?.at) {
        const planned = plannedMinutes(ride);
        const elapsed = (now - started.at) / MIN;
        const minutes = Math.floor(elapsed - planned * 1.25);
        if (minutes > 0) found.push({ id: ride.id, rideId: ride.id, type: 'Running late', cause: `Planned ${planned} min, running ${Math.floor(elapsed)} min`, minutes });
      }
    }
  });
  return found
    .map(d => ({ ...d, severity: severityOfDelay(d.minutes), ride: rides.find(r => r.id === d.rideId) }))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.minutes - a.minutes);
}

export const DELAY_REASONS = ['No driver available', 'Driver stuck in traffic', 'Driver took a wrong route', 'Vehicle problem', 'Passenger not ready', 'Road closure', 'Other'];

export function scheduledState(s, now) {
  if (s.status !== 'Scheduled') return s.status;
  if (s.at < now) return 'Overdue';
  if (!s.driver && s.at - now < 60 * MIN) return 'At risk';
  return 'Scheduled';
}

// Live demand and supply for every zone. Demand: requests waiting for a driver. Supply: available drivers.
export function zoneBalance(rides, drivers, ops, scheduled, now) {
  const rows = ZONES.map(zone => {
    const demand = rides.filter(r => isWaiting(r) && zoneOfPlace(r.pickup) === zone.id).length
      + scheduled.filter(s => !s.driver && s.status === 'Scheduled' && s.at - now < 60 * MIN && zoneOfPlace(s.pickup) === zone.id).length;
    const supply = drivers.filter(d => availabilityOf(d, rides, drivers, ops) === 'Available' && zoneOfPlace(areaOf(d)) === zone.id).length;
    const gap = supply - demand;
    const status = gap < 0 ? 'Shortage' : gap > 1 ? 'Surplus' : 'Balanced';
    return { zone, demand, supply, gap, status };
  });
  const surplus = rows.filter(r => r.status === 'Surplus').map(r => ({ ...r, spare: r.gap - 1 }));
  const suggestions = [];
  rows.filter(r => r.status === 'Shortage').forEach(short => {
    let need = -short.gap;
    surplus.forEach(from => {
      if (need <= 0 || from.spare <= 0) return;
      const n = Math.min(need, from.spare);
      from.spare -= n;
      need -= n;
      suggestions.push(`Move ${n} driver${n > 1 ? 's' : ''} from ${from.zone.name} to ${short.zone.name}`);
    });
    if (need > 0) suggestions.push(`${short.zone.name} is short of ${need} driver${need > 1 ? 's' : ''}. Ask offline drivers to go online or offer an incentive.`);
  });
  return { rows, suggestions };
}

export function currentSlotIndex(now) {
  const hour = new Date(now).getHours();
  if (hour < 6) return SLOTS.length - 1;
  return Math.min(SLOTS.length - 1, Math.floor((hour - 6) / 3));
}
export const expectedDemand = (zoneId, now) => DEMAND_HISTORY[zoneId][currentSlotIndex(now)];

// Alerts for the Overview and the Notifications page: the old alerts plus the new modules.
export function buildOpsAlerts(data, now) {
  const { rideRecords, drivers, ops, sos, incidents, scheduled, tasks, rideHistory } = data;
  const alerts = buildAlerts(rideRecords, drivers, ops, now);
  const extra = [];

  (sos || []).filter(s => s.status !== 'Resolved').forEach(s =>
    extra.push({ id: `sos-${s.id}`, priority: s.status === 'Active' ? 'Critical' : 'High', type: 'SOS', text: `${s.id}: ${s.raisedBy} SOS on ${s.rideId} at ${s.location}`, page: 'SOS & Emergency Management' }));

  buildDelays(rideRecords, rideHistory, now)
    .filter(d => d.type !== 'Late pickup')
    .forEach(d => extra.push({ id: `delay-${d.id}`, priority: d.severity, type: 'Ride delay', text: `${d.rideId}: ${d.type}, ${d.minutes} min late`, page: 'Ride Delay Management', rideId: d.rideId }));

  (incidents || []).filter(i => i.status !== 'Resolved' && i.status !== 'Closed' && (i.severity === 'High' || i.severity === 'Critical')).forEach(i =>
    extra.push({ id: `inc-${i.id}`, priority: i.severity, type: 'Incident', text: `${i.id}: ${i.title}`, page: 'Incident Management' }));

  (scheduled || []).filter(s => ['At risk', 'Overdue'].includes(scheduledState(s, now))).forEach(s =>
    extra.push({ id: `sched-${s.id}`, priority: 'High', type: 'Scheduled ride', text: `${s.id}: ${s.passenger} at ${formatTime(s.at)} has no driver`, page: 'Scheduling & Shared Rides' }));

  (tasks || []).filter(t => t.status !== 'Done' && t.due < now).forEach(t =>
    extra.push({ id: `task-${t.id}`, priority: 'Medium', type: 'Task overdue', text: `${t.id}: ${t.title} (${t.assignee})`, page: 'Operations Team & Task Management' }));

  const withStatus = extra.map(a => ({ ...a, status: ops.alertStatus[a.id] || 'New' }));
  return [...alerts, ...withStatus].sort((a, b) => SEVERITY_RANK[a.priority] - SEVERITY_RANK[b.priority]);
}
