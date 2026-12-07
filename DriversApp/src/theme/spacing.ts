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

export const radii = {
  xs: 12,
  sm: 12,
  md: 12,
  lg: 18,
  xl: 26,
  xxl: 26,
  pill: 999,
} as const;

export const layout = {
  hitTargetMin: 48,
  screenPadding: 20,
  headerMinHeight: 56,
  cardRadius: 26,
  tileRadius: 18,
  heroRadius: 26,
  primaryButtonHeight: 54,
  iconButtonSize: 40,
} as const;

export const elevation = {
  none: {
    shadowColor: '#2F7BFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowColor: '#2F7BFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  md: {
    shadowColor: '#2F7BFF',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  lg: {
    shadowColor: '#2F7BFF',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.14,
    shadowRadius: 32,
    elevation: 7,
  },
} as const;
