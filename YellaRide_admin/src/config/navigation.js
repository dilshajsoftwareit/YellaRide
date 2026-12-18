import {
  LayoutDashboard, Radio, Map, Users, Timer, Radar, CarFront, Send, Cpu,
  CalendarClock, Hourglass, CircleX, UserRound, Siren, TriangleAlert,
  ChartNoAxesCombined, FileText, Bell, ListChecks, Truck, FileWarning,
  Ticket, MessageSquareWarning, SearchCheck, ClipboardCheck, Wallet,
  ShieldAlert, Headset, BookOpen, Star, History
} from 'lucide-react';

export const ADMIN_PAGES = [
  { id: 'overview', label: 'Overview' },
  { id: 'passengers', label: 'Passengers' },
  { id: 'drivers', label: 'Drivers' },
  { id: 'driver-kyc', label: 'Driver KYC' },
  { id: 'feedback', label: 'App Feedback & Reviews' },
  { id: 'wallet', label: 'Wallet & Transactions' },
  { id: 'payments', label: 'Payments & Earnings' },
  { id: 'pricing', label: 'Pricing & Configuration' },
  { id: 'settings', label: 'Settings' },
  { id: 'permissions', label: 'Permissions' },
  { id: 'activity', label: 'Activity Log' }
];

export const OPERATIONS_MENU = [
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

export const SUPPORT_MENU = [
  { section: 'Support Desk', id: 'overview', label: 'Support Overview', icon: LayoutDashboard },
  { section: 'Support Desk', id: 'tickets', label: 'Ticket Management', icon: Ticket },
  { section: 'Support Desk', id: 'complaints', label: 'Complaints Management', icon: MessageSquareWarning },
  { section: 'Support Desk', id: 'investigation', label: 'Complaint Investigation', icon: SearchCheck },
  { section: 'Support Desk', id: 'resolution', label: 'Resolution & Escalation', icon: ClipboardCheck },
  { section: 'Support Desk', id: 'refunds', label: 'Refunds & Payments', icon: Wallet },

  { section: 'Channels & Tools', id: 'lookup', label: 'Customer & Driver Lookup', icon: Users },
  { section: 'Channels & Tools', id: 'safety', label: 'Safety & Emergency', icon: ShieldAlert },
  { section: 'Channels & Tools', id: 'calls', label: 'Call Center', icon: Headset },
  { section: 'Channels & Tools', id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { section: 'Channels & Tools', id: 'feedback', label: 'Support Feedback', icon: Star },
  { section: 'Channels & Tools', id: 'activity', label: 'Activity Log', icon: History }
];
