import {
  isCompactViewport,
  isTabletViewport,
  moderateScale,
  scale,
  verticalScale,
} from '../theme/responsive';

describe('responsive utilities', () => {
  test('scales proportionally on 390x844 baseline', () => {
    expect(scale(16, 390)).toBe(16);
    expect(verticalScale(24, 844)).toBe(24);
    expect(moderateScale(20, 0.5, 390)).toBe(20);
  });

  test('detects compact and tablet viewports cleanly', () => {
    expect(isCompactViewport(360, 640)).toBe(true);
    expect(isCompactViewport(412, 915)).toBe(false);
    expect(isTabletViewport(430)).toBe(false);
    expect(isTabletViewport(768)).toBe(true);
  });

  test('caps scale on tablets so UI does not blow up', () => {
    const phoneScale = scale(100, 430);
    const tabletScale = scale(100, 1024);
    expect(tabletScale).toBeLessThanOrEqual(135);
    expect(tabletScale).toBeGreaterThanOrEqual(phoneScale);
  });
});
