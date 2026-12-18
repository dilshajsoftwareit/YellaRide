import './EtaTracking.css';

import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Tooltip as MapTooltip,
  useMap
} from 'react-leaflet';
import L from 'leaflet';

import {
  PageTitle,
  Stats,
  Panel,
  Badge,
  SearchBox,
  Filter,
  Table,
  ViewButton,
  PersonCell,
  VehicleBadge
} from './OpsShared';

// Demo routes use illustrative Visakhapatnam coordinates.
// These are not verified road routes or real GPS readings.
const ROUTES = [
  {
    name: 'MVP Colony → RTC Complex',
    points: [
      [17.7430, 83.3360],
      [17.7390, 83.3320],
      [17.7330, 83.3260],
      [17.7270, 83.3200],
      [17.7200, 83.3140],
      [17.7140, 83.3080],
      [17.7060, 83.3000]
    ]
  },
  {
    name: 'Beach Road → Railway Station',
    points: [
      [17.7200, 83.3350],
      [17.7150, 83.3300],
      [17.7100, 83.3250],
      [17.7050, 83.3170],
      [17.7020, 83.3090],
      [17.7000, 83.3010]
    ]
  },
  {
    name: 'Gajuwaka → NAD Junction',
    points: [
      [17.6870, 83.2180],
      [17.6930, 83.2250],
      [17.7000, 83.2330],
      [17.7080, 83.2410],
      [17.7160, 83.2500],
      [17.7280, 83.2600]
    ]
  }
];

const DEMO_SECONDS = 120;

const carIcon = L.divIcon({
  className: 'yr-live-car-icon',
  html: '<div>🚕</div>',
  iconSize: [42, 42],
  iconAnchor: [21, 21]
});

const pickupIcon = L.divIcon({
  className: 'yr-live-location-icon',
  html: '<div class="pickup">P</div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15]
});

const dropIcon = L.divIcon({
  className: 'yr-live-location-icon',
  html: '<div class="drop">D</div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15]
});

// Calculate distance between two coordinates.
function distanceKm(a, b) {
  const rad = n => (n * Math.PI) / 180;

  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);

  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) *
      Math.cos(rad(b[0])) *
      Math.sin(dLng / 2) ** 2;

  return (
    6371 *
    2 *
    Math.atan2(
      Math.sqrt(x),
      Math.sqrt(1 - x)
    )
  );
}

// Calculate route distance and individual segments.
function routeMetrics(points) {
  const segments = [];
  let total = 0;

  for (let i = 1; i < points.length; i++) {
    const length = distanceKm(
      points[i - 1],
      points[i]
    );

    segments.push(length);
    total += length;
  }

  return { segments, total };
}

// Find simulated vehicle position based on progress.
function positionAt(points, metrics, progress) {
  if (progress <= 0) return points[0];

  if (progress >= 1) {
    return points[points.length - 1];
  }

  let remaining = metrics.total * progress;

  for (let i = 0; i < metrics.segments.length; i++) {
    const length = metrics.segments[i];

    if (remaining <= length) {
      const t = length ? remaining / length : 0;

      return [
        points[i][0] +
          (points[i + 1][0] - points[i][0]) * t,
        points[i][1] +
          (points[i + 1][1] - points[i][1]) * t
      ];
    }

    remaining -= length;
  }

  return points[points.length - 1];
}

// Automatically fit the map to the selected route.
function FitMap({ points }) {
  const map = useMap();

  useEffect(() => {
    map.fitBounds(points, {
      padding: [45, 45],
      maxZoom: 14
    });
  }, [map, points]);

  return null;
}

// Animated map for the selected ride.
function LiveDemoMap({ route, progress }) {
  const metrics = useMemo(
    () => routeMetrics(route.points),
    [route]
  );

  const vehicle = positionAt(
    route.points,
    metrics,
    progress
  );

  const travelled = [route.points[0]];

  let remaining = metrics.total * progress;

  for (let i = 0; i < metrics.segments.length; i++) {
    if (remaining >= metrics.segments[i]) {
      travelled.push(route.points[i + 1]);
      remaining -= metrics.segments[i];
    } else {
      travelled.push(vehicle);
      break;
    }
  }

  return (
    <div className="yr-live-eta-map">
      <MapContainer
        center={route.points[0]}
        zoom={13}
        scrollWheelZoom={false}
        style={{
          width: '100%',
          height: '100%'
        }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitMap points={route.points} />

        <Polyline
          positions={route.points}
          pathOptions={{
            color: '#94a3b8',
            weight: 7
          }}
        />

        <Polyline
          positions={travelled}
          pathOptions={{
            color: '#2563eb',
            weight: 7
          }}
        />

        <Marker
          position={route.points[0]}
          icon={pickupIcon}
        >
          <MapTooltip>Pickup</MapTooltip>
        </Marker>

        <Marker
          position={route.points[route.points.length - 1]}
          icon={dropIcon}
        >
          <MapTooltip>Destination</MapTooltip>
        </Marker>

        <Marker
          position={vehicle}
          icon={carIcon}
        >
          <MapTooltip>
            Simulated driver position
          </MapTooltip>
        </Marker>
      </MapContainer>
    </div>
  );
}

// Each ride has its own demo tracking session.
function TrackingSession({ ride, route, openRide }) {
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(true);

  // Clock timestamp is updated from the interval,
  // never read directly during rendering.
  const [clock, setClock] = useState(null);

  useEffect(() => {
    if (!playing || elapsed >= DEMO_SECONDS) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setElapsed(previous =>
        Math.min(DEMO_SECONDS, previous + 1)
      );

      setClock(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [playing, elapsed]);

  const progress = Math.min(
    1,
    elapsed / DEMO_SECONDS
  );

  const minutesLeft = Math.ceil(
    (DEMO_SECONDS - elapsed) / 15
  );

  const metrics = useMemo(
    () => routeMetrics(route.points),
    [route]
  );

  const remainingKm =
    metrics.total * (1 - progress);

  const etaClock = clock === null
    ? 'Calculating...'
    : new Date(
        clock + minutesLeft * 60000
      ).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit'
      });

  const restartDemo = () => {
    setElapsed(0);
    setPlaying(true);
    setClock(null);
  };

  return (
    <Panel
      title="Live-Style Vehicle Tracking"
      text="Accelerated simulation: a complete trip takes 2 minutes."
    >
      <div className="yr-live-eta-layout">
        <LiveDemoMap
          route={route}
          progress={progress}
        />

        <div className="yr-live-eta-details">
          <div className="yr-live-eta-countdown">
            <small>ESTIMATED ARRIVAL IN</small>

            <strong>{minutesLeft} min</strong>

            <span>
              Expected arrival: {etaClock}
            </span>
          </div>

          <div className="yr-live-eta-metrics">
            <div>
              <small>Distance Left</small>
              <b>{remainingKm.toFixed(1)} km</b>
            </div>

            <div>
              <small>Trip Progress</small>
              <b>{Math.round(progress * 100)}%</b>
            </div>
          </div>

          <div className="yr-live-eta-route">
            <strong>{ride.id}</strong>

            <p>🟢 {ride.pickup}</p>
            <p>🔵 {ride.drop}</p>

            <p>
              Driver: {ride.driver || 'Unassigned'}
            </p>
          </div>

          <div className="yr-live-eta-controls">
            <button
              type="button"
              onClick={() =>
                setPlaying(previous => !previous)
              }
              disabled={elapsed >= DEMO_SECONDS}
            >
              {playing ? 'Pause Demo' : 'Resume Demo'}
            </button>

            <button
              type="button"
              onClick={restartDemo}
            >
              Restart Demo
            </button>
          </div>

          <ViewButton
            onClick={() => openRide(ride.id)}
          >
            View Ride Details
          </ViewButton>
        </div>
      </div>

      <p className="yr-live-eta-note">
        This is a simulated route and ETA.
        No real GPS or traffic information is connected.
        The displayed route is illustrative and may not
        match the selected ride's actual pickup and drop.
      </p>
    </Panel>
  );
}

// Main ETA Tracking page.
export default function EtaTracking({
  data,
  openRide
}) {
  const [search, setSearch] = useState('');
  const [state, setState] = useState('All');
  const [selectedId, setSelectedId] = useState('');

  const rides = data.rideRecords.filter(
    r => r.status === 'Ongoing'
  );

  const selectedRide =
    rides.find(r => r.id === selectedId) ||
    rides[0] ||
    null;

  const selectedIndex = selectedRide
    ? rides.findIndex(r => r.id === selectedRide.id)
    : 0;

  const route = ROUTES[selectedIndex % ROUTES.length];

  const filtered = rides.filter(r => {
    const matchesSearch = [
      r.id,
      r.passenger,
      r.driver,
      r.pickup,
      r.drop
    ].some(value =>
      String(value || '')
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    );

    // ETA statuses are illustrative because
    // the demo does not receive real-time traffic data.
    const matchesStatus =
      state === 'All' ||
      state === 'On time' ||
      state === 'Arriving soon';

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="yr-live-eta-page">
      <PageTitle
        title="Route & ETA Monitoring"
        text="Animated vehicle tracking and estimated arrival — demo simulation."
      >
        <span className="yr-live-eta-badge">
          ● LIVE DEMO SIMULATION
        </span>
      </PageTitle>

      <Stats
        items={[
          {
            label: 'Ongoing Rides',
            value: rides.length
          },
          {
            label: 'Selected Ride',
            value: selectedRide
              ? selectedRide.id
              : 'N/A'
          },
          {
            label: 'Tracking',
            value: selectedRide
              ? 'Demo Active'
              : 'N/A'
          }
        ]}
      />

      {selectedRide ? (
        <>
          <div className="yr-live-eta-toolbar">
            <label htmlFor="yr-live-ride-select">
              Select Ride
            </label>

            <select
              id="yr-live-ride-select"
              className="chart-select"
              value={selectedRide.id}
              onChange={event =>
                setSelectedId(event.target.value)
              }
            >
              {rides.map(r => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.pickup} → {r.drop}
                </option>
              ))}
            </select>
          </div>

          <TrackingSession
            key={selectedRide.id}
            ride={selectedRide}
            route={route}
            openRide={openRide}
          />
        </>
      ) : (
        <Panel title="Vehicle Tracking">
          No ongoing rides available.
        </Panel>
      )}

      <div className="driver-toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search ongoing rides"
        />

        <Filter
          label="ETA status"
          value={state}
          onChange={setState}
          options={[
            'On time',
            'Arriving soon'
          ]}
        />
      </div>

      <Panel
        title={`Ongoing Rides (${filtered.length})`}
        text="Select a ride to view its demo tracking."
      >
        <Table
          headers={[
            'Ride',
            'Passenger',
            'Driver',
            'Vehicle',
            'Route',
            'Status',
            'Action'
          ]}
          empty="No ongoing rides match the filters."
          rows={filtered.map(r => (
            <tr key={r.id}>
              <td className="ride-id">
                <strong>{r.id}</strong>
              </td>

              <td><PersonCell name={r.passenger} role="passenger" /></td>

              <td><PersonCell name={r.driver} role="driver" /></td>

              <td><VehicleBadge type={r.vehicle} /></td>

              <td>
                {r.pickup} → {r.drop}
              </td>

              <td>
                <Badge value={r.status} />
              </td>

              <td>
                <ViewButton
                  onClick={() =>
                    setSelectedId(r.id)
                  }
                >
                  Track Ride
                </ViewButton>
              </td>
            </tr>
          ))}
        />
      </Panel>
    </div>
  );
}
