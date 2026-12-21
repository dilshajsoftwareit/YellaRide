import { clampPanelTop, DEFAULT_RIDE_PANEL_TOP, RIDE_PANEL_STOPS, snapPanelTop } from '../utils/ridePanelLayout';
describe('ride panel sizing', () => {
  it('bounds movement so the map and ride actions remain visible', () => {
    expect(clampPanelTop(-1)).toBe(RIDE_PANEL_STOPS[0]);
    expect(clampPanelTop(2)).toBe(RIDE_PANEL_STOPS[2]);
    expect(clampPanelTop(DEFAULT_RIDE_PANEL_TOP)).toBe(DEFAULT_RIDE_PANEL_TOP);
  });
  it('snaps upward or downward to the nearest stable position', () => {
    expect(snapPanelTop(0.19)).toBe(RIDE_PANEL_STOPS[0]);
    expect(snapPanelTop(0.33)).toBe(RIDE_PANEL_STOPS[1]);
    expect(snapPanelTop(0.44)).toBe(DEFAULT_RIDE_PANEL_TOP);
    expect(snapPanelTop(0.55)).toBe(RIDE_PANEL_STOPS[2]);
    expect(DEFAULT_RIDE_PANEL_TOP).toBe(0.46);
  });
});
