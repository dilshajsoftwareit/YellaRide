import {
  LayoutDashboard, Radio, Map, Users, Timer, Radar, CarFront, Send, Cpu, CalendarClock, Hourglass,
  CircleX, UserRound, Siren, TriangleAlert, ChartNoAxesCombined, FileText, Bell, ListChecks, Truck, FileWarning
} from 'lucide-react';

import WorkspaceShell from './WorkspaceShell';

// The 20 Operations modules (Complaints & Support lives in the Support dashboard).
// "section" groups the sidebar. "label" is a shorter sidebar text for long page names.
const operationsMenu = [
  { section: 'Monitor', name: 'Operations Overview', icon: LayoutDashboard },
  { section: 'Monitor', name: 'Live Ride Monitoring', icon: Radio },
  { section: 'Monitor', name: 'Live Map & Location Tracking', label: 'Live Map & Tracking', icon: Map },
  { section: 'Monitor', name: 'Driver Monitoring', icon: Users },
  { section: 'Monitor', name: 'Route & ETA Monitoring', icon: Timer },
  { section: 'Monitor', name: 'DemandRadar', label: 'Demand Radar', icon: Radar },

  { section: 'Rides', name: 'Ride Management', icon: CarFront },
  { section: 'Rides', name: 'Driver Dispatch & Allocation', label: 'Dispatch & Allocation', icon: Send },
  { section: 'Rides', name: 'AI Driver Matching Monitor', label: 'AI Matching Monitor', icon: Cpu },
  { section: 'Rides', name: 'Scheduling & Shared Rides', icon: CalendarClock },
  { section: 'Rides', name: 'Ride Delay Management', label: 'Ride Delays', icon: Hourglass },
  { section: 'Rides', name: 'Cancellation Management', label: 'Cancellations', icon: CircleX },
  { section: 'Rides', name: 'Passenger Management', label: 'Passengers', icon: UserRound },

  { section: 'Safety', name: 'SOS & Emergency Management', label: 'SOS & Emergency', icon: Siren },
  { section: 'Safety', name: 'Incident Management', icon: TriangleAlert },

  { section: 'Performance', name: 'Driver Performance Monitoring', label: 'Driver Performance', icon: ChartNoAxesCombined },
  { section: 'Performance', name: 'Operational Reports & Analytics', label: 'Reports & Analytics', icon: FileText },

  { section: 'Team', name: 'Notifications & Alerts', icon: Bell },
  { section: 'Team', name: 'Operations Team & Task Management', label: 'Tasks & Team', icon: ListChecks },

  { section: 'Fleet & Compliance', name: 'Fleet & Vehicle Operations', label: 'Fleet & Vehicles', icon: Truck },
  { section: 'Fleet & Compliance', name: 'Document Expiry', icon: FileWarning }
];

export default function OperationsLayout(props) {
  return (
    <WorkspaceShell
      {...props}
      className="operations-workspace"
      panelName="OPERATIONS PANEL"
      sectionLabel="OPERATIONS"
      workspaceName="Operations"
      menu={operationsMenu}
    />
  );
}
