import { useCallback, useState } from 'react';
import './operations.css';
import { logAction } from '../../config/audit';
import { useNow, useStored } from './opsLogic';
import { RideModal } from './OpsShared';
import OperationsOverview from './OperationsOverview';
import LiveRides from './LiveRides';
import LiveMap from './LiveMap';
import RideDispatch from './RideDispatch';
import RideManagement from './RideManagement';
import DriverOperations from './DriverOperations';
import CancellationIssues from './CancellationIssues';
import AlertsNotifications from './AlertsNotifications';
import OperationalReports from './OperationalReports';
import FleetVehicles from './FleetVehicles';
import PassengerManagement from './PassengerManagement';
import RideDelays from './RideDelays';
import IncidentManagement from './IncidentManagement';
import SosEmergency from './SosEmergency';
import SchedulingShared from './SchedulingShared';
import DemandRadar from './DemandRadar';
import TeamTasks from './TeamTasks';
import EtaTracking from './EtaTracking';
import DriverPerformance from './DriverPerformance';
import ParcelDelivery from '../admin/ParcelDelivery';
import { SEED_SOS, SEED_INCIDENTS, SEED_TASKS, SEED_SCHEDULED, SEED_SHARED, STAFF } from '../../data/opsModules';

const PAGES = {
  'Operations Overview': OperationsOverview,
  'Live Ride Monitoring': LiveRides,
  'Live Map & Location Tracking': LiveMap,
  'Driver Monitoring': DriverOperations,
  'Route & ETA Monitoring': EtaTracking,
  'Driver Performance Monitoring': DriverPerformance,
  'DemandRadar': DemandRadar,
  'Ride Management': RideManagement,
  'Parcel Delivery': ParcelDelivery,
  'Driver Dispatch & Allocation': RideDispatch,
  'Scheduling & Shared Rides': SchedulingShared,
  'Ride Delay Management': RideDelays,
  'Cancellation Management': CancellationIssues,
  'Passenger Management': PassengerManagement,
  'SOS & Emergency Management': SosEmergency,
  'Incident Management': IncidentManagement,
  'Notifications & Alerts': AlertsNotifications,
  'Operational Reports & Analytics': OperationalReports,
  'Operations Team & Task Management': TeamTasks,
  'Fleet & Vehicle Operations': FleetVehicles
};

export default function OperationsPages({
  page,
  setActivePage,
  rideRecords,
  setRideRecords,
  drivers,
  passengers = [],
  user,
  rideHistory,
  addRideHistory,
  readOnly = false
}) {
  const now = useNow();
  const [duty, setDutyRaw] = useStored('yellaride_driver_duty', {});
  const [vehicleIssues, setVehicleIssuesRaw] = useStored('yellaride_vehicle_issues', {});
  const [alertStatus, setAlertStatusRaw] = useStored('yellaride_alert_status', {});

  const [sos, setSosRaw] = useStored('yellaride_ops_sos', SEED_SOS);
  const [incidents, setIncidentsRaw] = useStored('yellaride_ops_incidents', SEED_INCIDENTS);
  const [tasks, setTasksRaw] = useStored('yellaride_ops_tasks', SEED_TASKS);
  const [scheduled, setScheduledRaw] = useStored('yellaride_ops_scheduled', SEED_SCHEDULED);
  const [shared, setSharedRaw] = useStored('yellaride_ops_shared', SEED_SHARED);
  const [delayMeta, setDelayMetaRaw] = useStored('yellaride_ops_delay_meta', {});
  const [passengerOps, setPassengerOpsRaw] = useStored('yellaride_ops_passenger_flags', {});
  const [staff, setStaffRaw] = useStored('yellaride_ops_staff', STAFF);
  const [opsLog, setOpsLogRaw] = useStored('yellaride_ops_log', []);

  // Guard all state mutations when Admin opens Operations in Read-Only mode
  const guard = useCallback(fn => (...args) => { if (!readOnly) fn(...args); }, [readOnly]);
  const setRideRecordsSafe = useCallback((...args) => { if (!readOnly) setRideRecords(...args); }, [readOnly, setRideRecords]);
  const addRideHistorySafe = useCallback((...args) => { if (!readOnly) addRideHistory(...args); }, [readOnly, addRideHistory]);

  const operator = user?.name || 'Operator';
  const log = useCallback(text => {
    if (readOnly) return;
    logAction(user, text, 'Operations');
    setOpsLogRaw(previous => [{ id: `${Date.now()}-${Math.random()}`, at: Date.now(), by: operator, text }, ...previous].slice(0, 300));
  }, [readOnly, user, operator, setOpsLogRaw]);

  const [openRideId, setOpenRideId] = useState(null);
  const closeRide = useCallback(() => setOpenRideId(null), []);

  const data = {
    rideRecords,
    setRideRecords: setRideRecordsSafe,
    drivers,
    passengers,
    rideHistory,
    addRideHistory: addRideHistorySafe,
    ops: { duty, vehicleIssues, alertStatus },
    setDuty: guard(setDutyRaw),
    setVehicleIssues: guard(setVehicleIssuesRaw),
    setAlertStatus: guard(setAlertStatusRaw),
    user,
    operator,
    log,
    opsLog,
    readOnly,
    sos,
    setSos: guard(setSosRaw),
    incidents,
    setIncidents: guard(setIncidentsRaw),
    tasks,
    setTasks: guard(setTasksRaw),
    scheduled,
    setScheduled: guard(setScheduledRaw),
    shared,
    setShared: guard(setSharedRaw),
    delayMeta,
    setDelayMeta: guard(setDelayMetaRaw),
    passengerOps,
    setPassengerOps: guard(setPassengerOpsRaw),
    staff,
    setStaff: guard(setStaffRaw)
  };

  const Page = PAGES[page];
  if (!Page) return null;

  return (
    <div className="ops-page">
      <Page data={data} now={now} openRide={setOpenRideId} goTo={setActivePage} readOnly={readOnly} />
      {openRideId && <RideModal key={openRideId} rideId={openRideId} onClose={closeRide} now={now} data={data} />}
    </div>
  );
}
