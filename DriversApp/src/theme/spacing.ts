import type { ColorPalette } from './colors';

/** 4-point spacing scale (4, 8, 12, 16, 20, 24, 32, 40). */
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

/**
 * Corner radii, per the brief:
 * small elements 8–12 · buttons/inputs 12–16 · cards 16–24 · hero 24–32.
 */
export const radii = {
  xs: 10,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 28,
  pill: 999,
} as const;

export const layout = {
  hitTargetMin: 48,
  screenPadding: 20,
  headerMinHeight: 56,
  cardRadius: 20,
  tileRadius: 16,
  heroRadius: 28,
  primaryButtonHeight: 56,
  iconButtonSize: 44,
} as const;

type Shadow = {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
};

const none: Shadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0,
  shadowRadius: 0,
  elevation: 0,
};

/**
 * Static fallback (light-theme values). Prefer `useTheme().elevation`,
 * which returns the theme-aware set from `getElevation`.
 */
export const elevation = {
  none,
  sm: {
    shadowColor: '#14243A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  md: {
    shadowColor: '#14243A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  lg: {
    shadowColor: '#14243A',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 8,
  },
} as const;

export type ElevationSet = {
  none: Shadow;
  sm: Shadow;
  md: Shadow;
  lg: Shadow;
  /** Colored glow for primary CTAs and blue hero cards. */
  glow: Shadow;
};

/** Theme-aware shadows: soft blue-navy in light mode, deeper and tighter in dark mode. */
export function getElevation(colors: ColorPalette): ElevationSet {
  const dark = colors.mode === 'dark';
  return {
    none,
    sm: {
      shadowColor: colors.shadowTint,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: dark ? 0.35 : 0.06,
      shadowRadius: 12,
      elevation: 2,
    },
    md: {
      shadowColor: colors.shadowTint,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: dark ? 0.42 : 0.08,
      shadowRadius: 20,
      elevation: 4,
    },
    lg: {
      shadowColor: colors.shadowTint,
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: dark ? 0.5 : 0.12,
      shadowRadius: 28,
      elevation: 8,
    },
    glow: {
      shadowColor: colors.primaryGlow,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: dark ? 0.4 : 0.28,
      shadowRadius: 18,
      elevation: 6,
    },
  };
}

export const edge = { standard: 1, focused: 2, row: 1 } as const;
