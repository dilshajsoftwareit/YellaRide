import './LiveRides.css';

import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Tooltip,
  useMap
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import {
  PageTitle,
  Panel,
  Badge,
  SearchBox,
  Filter,
  ViewButton
} from './OpsShared';

import {
  OPEN,
  rideTime,
  duration,
  rupees,
  placeOf,
  CITY_CENTER
} from './opsLogic';

const DEMO_SECONDS = 120;

// Map marker icons
const icon = (text, background) =>
  L.divIcon({
    className: 'yr-tracking-marker',
    html: `<span style="background:${background}">${text}</span>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19]
  });

const carIcon = icon('🚕', '#ffffff');
const pickupIcon = icon('P', '#16a34a');
const dropIcon = icon('D', '#2563eb');

// Validate coordinates
const validPoint = point =>
  Array.isArray(point) &&
  point.length === 2 &&
  point.every(Number.isFinite);

// Distance between coordinates
const distanceKm = (a, b) => {
  const rad = n => (n * Math.PI) / 180;

  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);

  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) *
      Math.cos(rad(b[0])) *
      Math.sin(dLon / 2) ** 2;

  return (
    6371 *
    2 *
    Math.atan2(
      Math.sqrt(x),
      Math.sqrt(1 - x)
    )
  );
};

// Illustrative route, not real road geometry
function demoRoute(ride) {
  const start = placeOf(ride.pickup);
  const end = placeOf(ride.drop);

  if (!validPoint(start) || !validPoint(end)) {
    return null;
  }

  const mid = [
    (start[0] + end[0]) / 2 +
      (end[1] - start[1]) * 0.07,

    (start[1] + end[1]) / 2 -
      (end[0] - start[0]) * 0.07
  ];

  return [start, mid, end];
}

// Calculate moving vehicle position
function interpolateRoute(points, progress) {
  const lengths = points
    .slice(1)
    .map((point, index) =>
      distanceKm(points[index], point)
    );

  const total = lengths.reduce(
    (sum, value) => sum + value,
    0
  );

  let left =
    Math.max(0, Math.min(1, progress)) * total;

  const travelled = [points[0]];

  for (let i = 0; i < lengths.length; i++) {
    const segment = lengths[i];

    if (left >= segment) {
      travelled.push(points[i + 1]);
      left -= segment;
    } else {
      const t = segment ? left / segment : 0;

      const position = [
        points[i][0] +
          (points[i + 1][0] - points[i][0]) * t,

        points[i][1] +
          (points[i + 1][1] - points[i][1]) * t
      ];

      travelled.push(position);

      return {
        position,
        travelled,
        total
      };
    }
  }

  return {
    position: points[points.length - 1],
    travelled: points,
    total
  };
}

// Automatically focus the selected route
function FocusRoute({ points }) {
  const map = useMap();

  useEffect(() => {
    if (points?.length) {
      map.fitBounds(points, {
        padding: [45, 45],
        maxZoom: 14
      });
    } else {
      map.setView(CITY_CENTER, 12);
    }
  }, [map, points]);

  return null;
}

// Live-style tracking map
function TrackingMap({
  ride,
  progress,
  allRides,
  onSelect
}) {
  const points = useMemo(
    () => (ride ? demoRoute(ride) : null),
    [ride]
  );

  const travel = points
    ? interpolateRoute(points, progress)
    : null;

  return (
    <div className="yr-live-rides-map">
      <MapContainer
        center={CITY_CENTER}
        zoom={12}
        scrollWheelZoom={false}
        style={{
          height: '100%',
          width: '100%'
        }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FocusRoute points={points} />

        {points && travel ? (
          <>
            <Polyline
              positions={points}
              pathOptions={{
                color: '#94a3b8',
                weight: 7
              }}
            />

            <Polyline
              positions={travel.travelled}
              pathOptions={{
                color: '#2563eb',
                weight: 7
              }}
            />

            <Marker
              position={points[0]}
              icon={pickupIcon}
            >
              <Tooltip>
                Pickup: {ride.pickup}
              </Tooltip>
            </Marker>

            <Marker
              position={points[points.length - 1]}
              icon={dropIcon}
            >
              <Tooltip>
                Drop: {ride.drop}
              </Tooltip>
            </Marker>

            <Marker
              position={travel.position}
              icon={carIcon}
            >
              <Tooltip>
                Simulated position: {ride.id}
              </Tooltip>
            </Marker>
          </>
        ) : (
          allRides.map(r => {
            const position = placeOf(r.pickup);

            return validPoint(position) ? (
              <Marker
                key={r.id}
                position={position}
                icon={
                  r.status === 'Ongoing'
                    ? carIcon
                    : pickupIcon
                }
                eventHandlers={{
                  click: () => onSelect(r.id)
                }}
              >
                <Tooltip>
                  {r.id} · {r.status} · {r.pickup}
                </Tooltip>
              </Marker>
            ) : null;
          })
        )}
      </MapContainer>
    </div>
  );
}

// Tracking session for a selected ride.
// A new key resets the session when the ride changes.
function RideTrackingSession({
  ride,
  rides,
  onSelect,
  onShowAll
}) {
  const [seconds, setSeconds] = useState(0);
  const [playing, setPlaying] = useState(true);

  const trackable = ride.status === 'Ongoing';

  useEffect(() => {
    if (!trackable || !playing) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setSeconds(previous =>
        Math.min(DEMO_SECONDS, previous + 1)
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [trackable, playing]);

  const progress = Math.min(
    1,
    seconds / DEMO_SECONDS
  );

  const points = useMemo(
    () => trackable ? demoRoute(ride) : null,
    [ride, trackable]
  );

  const km = points
    ? interpolateRoute(points, progress).total *
      (1 - progress)
    : null;

  const remainingSeconds = Math.max(
    0,
    DEMO_SECONDS - seconds
  );

  const demoMinutes = Math.ceil(
    remainingSeconds / 15
  );

  const restart = () => {
    setSeconds(0);
    setPlaying(true);
  };

  return (
    <>
      <TrackingMap
        ride={trackable ? ride : null}
        progress={progress}
        allRides={rides}
        onSelect={onSelect}
      />

      <div className="yr-live-rides-tracking">
        <div
          className="yr-live-rides-eta"
          style={{
            background: '#dbeafe',
            color: '#0b1f40',
            border: '1px solid #93c5fd'
          }}
        >
          <small
            style={{
              color: '#0b1f40',
              fontWeight: 900
            }}
          >
            {trackable
              ? 'SIMULATED ARRIVAL IN'
              : 'RIDE NOT YET STARTED'}
          </small>

          <strong
            style={{
              color: '#0b1f40',
              fontWeight: 900
            }}
          >
            {trackable
              ? (
                  seconds >= DEMO_SECONDS
                    ? 'Arrived'
                    : `${demoMinutes} min`
                )
              : 'Waiting for driver'}
          </strong>

          <span
            style={{
              color: '#0b1f40',
              fontWeight: 800
            }}
          >
            {ride.pickup} → {ride.drop}
          </span>
        </div>

        <div className="yr-live-rides-metrics">
          <span>
            <small>Distance remaining</small>
            <b>
              {km === null
                ? '—'
                : `${km.toFixed(1)} km`}
            </b>
          </span>

          <span>
            <small>Trip progress</small>
            <b>
              {trackable
                ? `${Math.round(progress * 100)}%`
                : '—'}
            </b>
          </span>
        </div>

        {trackable && (
          <div className="yr-live-rides-controls">
            <button
              type="button"
              disabled={seconds >= DEMO_SECONDS}
              onClick={() =>
                setPlaying(previous => !previous)
              }
            >
              {playing ? 'Pause' : 'Resume'}
            </button>

            <button
              type="button"
              onClick={restart}
            >
              Restart
            </button>
          </div>
        )}
      </div>

      <p className="yr-live-rides-disclaimer">
        Map positions, routes and ETAs are illustrative.
        No live GPS or road-routing service is connected.
      </p>

      <ViewButton onClick={onShowAll}>
        Show All Rides
      </ViewButton>
    </>
  );
}

// Main Live Ride Monitoring page
export default function LiveRides({
  data,
  now,
  openRide
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [vehicle, setVehicle] = useState('All');
  const [selectedId, setSelectedId] = useState(null);

  const term = search.trim().toLowerCase();

  const rides = data.rideRecords.filter(r =>
    OPEN(r) &&
    (status === 'All' || r.status === status) &&
    (vehicle === 'All' || r.vehicle === vehicle) &&
    [
      r.id,
      r.passenger,
      r.driver,
      r.pickup,
      r.drop
    ].some(value =>
      String(value || '')
        .toLowerCase()
        .includes(term)
    )
  );

  const selected =
    rides.find(r => r.id === selectedId) || null;

  const selectRide = rideId => {
    setSelectedId(rideId);
  };

  const showAll = () => {
    setSelectedId(null);
  };

  return (
    <div className="yr-live-rides-page">
      <PageTitle
        title="Live Ride Monitoring"
        text="Select a ride to follow its simulated vehicle position and ETA."
      >
        <span className="ops-muted">
          ● Demo simulation ·{' '}
          {new Date(now).toLocaleTimeString('en-IN')}
        </span>
      </PageTitle>

      <div className="driver-toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search ride ID, driver, passenger or area"
        />

        <Filter
          label="Statuses"
          value={status}
          onChange={setStatus}
          options={['Pending', 'Ongoing']}
        />

        <Filter
          label="Vehicles"
          value={vehicle}
          onChange={setVehicle}
          options={['Bike', 'Auto', 'Car']}
        />
      </div>

      <div className="ops-grid ops-live-grid">
        <Panel title={`Active Rides (${rides.length})`}>
          {rides.length ? (
            <ul className="ops-list ops-scroll tall">
              {rides.map(r => (
                <li
                  key={r.id}
                  className={
                    selectedId === r.id
                      ? 'selected'
                      : ''
                  }
                >
                  <button
                    type="button"
                    className="ops-pick"
                    onClick={() =>
                      selectRide(r.id)
                    }
                  >
                    <strong>
                      {r.id} ·{' '}
                      {r.driver || 'Not assigned'}
                    </strong>

                    <small>
                      {r.pickup} → {r.drop}
                    </small>

                    <small>
                      {r.passenger} ·{' '}
                      {rupees(r.fare)} · booked{' '}
                      {duration(
                        Math.max(
                          0,
                          now - rideTime(r)
                        )
                      )}{' '}
                      ago
                    </small>
                  </button>

                  <div className="ops-end">
                    <Badge value={r.status} />

                    <ViewButton
                      onClick={() =>
                        openRide(r.id)
                      }
                    >
                      Details
                    </ViewButton>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ops-muted">
              No open rides match these filters.
            </p>
          )}
        </Panel>

        <Panel
          title="Ride Tracking Map"
          text={
            selected
              ? `Selected: ${selected.id}`
              : 'Select a ride to track it'
          }
          actions={
            selected && (
              <ViewButton onClick={showAll}>
                Show all
              </ViewButton>
            )
          }
        >
          {selected ? (
            <RideTrackingSession
              key={selected.id}
              ride={selected}
              rides={rides}
              onSelect={selectRide}
              onShowAll={showAll}
            />
          ) : (
            <>
              <TrackingMap
                ride={null}
                progress={0}
                allRides={rides}
                onSelect={selectRide}
              />

              <p className="yr-live-rides-disclaimer">
                Select an ongoing ride to start
                simulated vehicle tracking.
                No real GPS is connected.
              </p>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
