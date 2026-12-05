import { Dimensions } from 'react-native';

export const BASELINE_WIDTH = 390;
export const BASELINE_HEIGHT = 844;
export const CONTENT_MAX_WIDTH = 560;
const MAX_TABLET_SCALE = 1.28;
const MIN_PHONE_SCALE = 0.86;

function clampRatio(ratio: number): number {
  return Math.min(Math.max(ratio, MIN_PHONE_SCALE), MAX_TABLET_SCALE);
}

export function getViewportDimensions(width?: number, height?: number) {
  const win = Dimensions.get('window');
  return {
    width: width ?? win.width,
    height: height ?? win.height,
  };
}

export function scale(size: number, viewportWidth?: number): number {
  const { width } = getViewportDimensions(viewportWidth);
  const effectiveWidth = Math.min(width, CONTENT_MAX_WIDTH);
  const ratio = clampRatio(effectiveWidth / BASELINE_WIDTH);
  return Math.round(size * ratio);
}

export function verticalScale(size: number, viewportHeight?: number): number {
  const { height } = getViewportDimensions(undefined, viewportHeight);
  const ratio = clampRatio(height / BASELINE_HEIGHT);
  return Math.round(size * ratio);
}

export function moderateScale(size: number, factor = 0.45, viewportWidth?: number): number {
  const scaled = scale(size, viewportWidth);
  return Math.round(size + (scaled - size) * factor);
}

export function isTabletViewport(viewportWidth?: number): boolean {
  const { width } = getViewportDimensions(viewportWidth);
  return width >= 600;
}

export function isCompactViewport(viewportWidth?: number, viewportHeight?: number): boolean {
  const { width, height } = getViewportDimensions(viewportWidth, viewportHeight);
  return width <= 360 || height <= 660;
}
