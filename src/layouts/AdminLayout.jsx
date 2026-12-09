import {
  LayoutDashboard,
  Users,
  CarFront,
  Wallet,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  FileCheck,
  Activity,
  Radio,
  Send,
  ClipboardList,
  UserCog,
  ShieldAlert,
  Ban,
  Gauge,
  Bell,
  BarChart3,
  Truck,
  Timer,
  Zap,
  CalendarClock,
  LifeBuoy,
  History
} from 'lucide-react';

import WorkspaceShell from './WorkspaceShell';

const adminMenu = [
  // Administration
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Passengers', icon: Users },
  { name: 'Drivers', icon: CarFront },
  { name: 'Driver KYC', icon: FileCheck },
  { name: 'Wallet & Transactions', icon: Wallet },
  { name: 'Payments & Earnings', icon: Wallet },
  { name: 'Pricing & Configuration', icon: SlidersHorizontal },

  // Operations (same pages the Operations Manager sees)
  { name: 'Operations Overview', icon: Activity },
  { name: 'Live Rides', icon: Radio },
  { name: 'Ride Dispatch', icon: Send },
  { name: 'Ride Management', icon: ClipboardList },
  { name: 'Driver Operations', icon: UserCog },
  { name: 'Safety Management', icon: ShieldAlert },
  { name: 'Cancellation & Ride Issues', icon: Ban },
  { name: 'Driver Performance', icon: Gauge },
  { name: 'Alerts & Notifications', icon: Bell },
  { name: 'Operational Reports', icon: BarChart3 },
  { name: 'Fleet & Vehicle Operations', icon: Truck },
  { name: 'ETA Tracking', icon: Timer },
  { name: 'Auto Dispatch', icon: Zap },
  { name: 'Document Expiry', icon: CalendarClock },

  // Support
  { name: 'Support & Complaints', icon: LifeBuoy },

  // Admin tools
  { name: 'Settings', icon: Settings },
  { name: 'Permissions', icon: ShieldCheck },
  { name: 'Activity Log', icon: History },
];

export default function AdminLayout(props) {
  return (
    <WorkspaceShell
      {...props}
      className="admin-workspace"
      panelName="ADMIN PANEL"
      sectionLabel="ADMINISTRATION"
      workspaceName="Administration"
      menu={adminMenu}
    />
  );
}