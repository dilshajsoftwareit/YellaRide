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

export default function OperationsPages({ page, setActivePage, rideRecords, setRideRecords, drivers, passengers = [], user, rideHistory, addRideHistory }) {
  const now = useNow();
  const [duty, setDuty] = useStored('yellaride_driver_duty', {});
  const [vehicleIssues, setVehicleIssues] = useStored('yellaride_vehicle_issues', {});
  const [alertStatus, setAlertStatus] = useStored('yellaride_alert_status', {});

  // New modules. Each key below is one API resource later.
  const [sos, setSos] = useStored('yellaride_ops_sos', SEED_SOS);
  const [incidents, setIncidents] = useStored('yellaride_ops_incidents', SEED_INCIDENTS);
  const [tasks, setTasks] = useStored('yellaride_ops_tasks', SEED_TASKS);
  const [scheduled, setScheduled] = useStored('yellaride_ops_scheduled', SEED_SCHEDULED);
  const [shared, setShared] = useStored('yellaride_ops_shared', SEED_SHARED);
  const [delayMeta, setDelayMeta] = useStored('yellaride_ops_delay_meta', {});
  const [passengerOps, setPassengerOps] = useStored('yellaride_ops_passenger_flags', {});
  const [staff, setStaff] = useStored('yellaride_ops_staff', STAFF);
  const [opsLog, setOpsLog] = useStored('yellaride_ops_log', []);

  const operator = user?.name || 'Operator';
  // BACKEND: POST /api/ops/activity
  const log = useCallback(text => {
    logAction(user, text, 'Operations');
    setOpsLog(previous => [{ id: `${Date.now()}-${Math.random()}`, at: Date.now(), by: operator, text }, ...previous].slice(0, 300));
  }, [user, operator, setOpsLog]);

  const [openRideId, setOpenRideId] = useState(null);
  const closeRide = useCallback(() => setOpenRideId(null), []);

  const data = {
    rideRecords, setRideRecords, drivers, passengers, rideHistory, addRideHistory,
    ops: { duty, vehicleIssues, alertStatus },
    setDuty, setVehicleIssues, setAlertStatus,
    user, operator, log, opsLog,
    sos, setSos, incidents, setIncidents, tasks, setTasks, scheduled, setScheduled,
    shared, setShared, delayMeta, setDelayMeta, passengerOps, setPassengerOps, staff, setStaff
  };
  const Page = PAGES[page];
  if (!Page) return null;

  return (
    <div className="drivers-page ops-page">
      <Page data={data} now={now} openRide={setOpenRideId} goTo={setActivePage} />
      {openRideId && <RideModal key={openRideId} rideId={openRideId} onClose={closeRide} now={now} data={data} />}
    </div>
  );
}
