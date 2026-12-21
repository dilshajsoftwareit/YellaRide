/** Panel overlay position; the route map itself retains its original fixed height. */
export const RIDE_PANEL_STOPS = [0.16, 0.32, 0.46] as const;
export const DEFAULT_RIDE_PANEL_TOP = RIDE_PANEL_STOPS[2];
export function clampPanelTop(value: number): number {
  return Math.max(RIDE_PANEL_STOPS[0], Math.min(RIDE_PANEL_STOPS[2], value));
}
export function snapPanelTop(value: number): number {
  return RIDE_PANEL_STOPS.reduce<number>((best, stop) =>
    Math.abs(stop - value) < Math.abs(best - value) ? stop : best, DEFAULT_RIDE_PANEL_TOP);
}
