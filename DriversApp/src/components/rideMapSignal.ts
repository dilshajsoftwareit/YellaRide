import { clampPanelTop, DEFAULT_RIDE_PANEL_TOP } from '../utils/ridePanelLayout';
import { useSyncExternalStore } from 'react';
let revision = 0;
const listeners = new Set<() => void>();
export function recenterRideMap() { revision += 1; listeners.forEach(fn => fn()); }
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function useRideMapSignal() { return useSyncExternalStore(subscribe, () => revision, () => revision); }

let demoRevision = 0;
const demoListeners = new Set<() => void>();
export function toggleRideMapDemo() { demoRevision += 1; demoListeners.forEach(fn => fn()); }
function subscribeDemo(fn: () => void) { demoListeners.add(fn); return () => { demoListeners.delete(fn); }; }
export function useRideMapDemoSignal() { return useSyncExternalStore(subscribeDemo, () => demoRevision, () => demoRevision); }

type RouteEstimate = { rideId: string; distanceM: number; durationS: number } | null;
let routeEstimate: RouteEstimate = null;
const routeListeners = new Set<() => void>();
export function publishRideRouteEstimate(info: RouteEstimate) {
  routeEstimate = info;
  routeListeners.forEach(fn => fn());
}
function subscribeRoute(fn: () => void) { routeListeners.add(fn); return () => { routeListeners.delete(fn); }; }
export function useRideRouteEstimate() { return useSyncExternalStore(subscribeRoute, () => routeEstimate, () => routeEstimate); }

let panelTop = DEFAULT_RIDE_PANEL_TOP as number;
const panelListeners = new Set<() => void>();
export function setRidePanelTop(value: number) {
  const next = clampPanelTop(value);
  if (next === panelTop) return;
  panelTop = next;
  panelListeners.forEach(fn => fn());
}
export function getRidePanelTop() { return panelTop; }
function subscribePanel(fn: () => void) { panelListeners.add(fn); return () => { panelListeners.delete(fn); }; }
export function useRidePanelTop() { return useSyncExternalStore(subscribePanel, getRidePanelTop, getRidePanelTop); }
