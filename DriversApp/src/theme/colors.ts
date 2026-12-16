import { ThemeMode } from '../types';

/**
 * YellaRide Driver — Electric Blue + Arctic White design tokens.
 *
 * Every key from the previous palette is kept (screens reference them directly),
 * so this file is a drop-in replacement. New tokens are grouped at the bottom
 * of the interface under "Phase 1 additions".
 */
export interface ColorPalette {
  mode: ThemeMode;
  sceneStart: string;
  sceneMid: string;
  sceneEnd: string;
  orbA: string;
  orbB: string;
  orbC: string;
  orbD: string;
  aiOrbStart: string;
  aiOrbMid: string;
  aiOrbEnd: string;
  primaryGradientStart: string;
  primaryGradientEnd: string;
  onlineGradientStart: string;
  onlineGradientEnd: string;
  dangerGradientStart: string;
  dangerGradientEnd: string;
  glassInnerGlow: string;
  glassSheen: string;
  glassSheenFade: string;
  glassBlurTint: string;
  glassClear: string;
  glassFrosted: string;
  glassFallback: string;
  glassTile: string;
  glassStrong: string;
  glassSolid: string;
  glassBorderLight: string;
  glassBorderDim: string;
  glow: string;
  highlight: string;
  transparent: string;
  glassFill: string;
  glassFillStrong: string;
  glassBorder: string;
  glassShadow: string;
  bgGradientStart: string;
  bgGradientEnd: string;
  orbPowder: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  onPrimary: string;
  powderAccent: string;
  inputFill: string;
  inputBorder: string;
  disabledBg: string;
  disabledBorder: string;
  disabledText: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  onAccent: string;
  accentText: string;
  chartBar: string;
  chartYellow: string;
  background: string;
  surface: string;
  surfaceTinted: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  online: string;
  onlineDot: string;
  onlineSoft: string;
  onOnline: string;
  offline: string;
  offlineDot: string;
  offlineSoft: string;
  warning: string;
  warningDot: string;
  warningSoft: string;
  danger: string;
  dangerDot: string;
  dangerSoft: string;
  onDanger: string;
  info: string;
  infoSoft: string;
  mapWater: string;
  mapPark: string;
  mapRoad: string;
  mapBlock: string;
  overlay: string;
  heroGradientStart: string;
  heroGradientEnd: string;
  qrForeground: string;
  qrBackground: string;
  sharedGradientStart: string;
  sharedGradientEnd: string;
  sharedAccent: string;
  sharedSoft: string;
  sharedBorder: string;
  onShared: string;
  tierSilverStart: string;
  tierSilverEnd: string;
  tierSilverBorder: string;
  tierSilverText: string;
  tierSilverSoft: string;
  tierGoldStart: string;
  tierGoldEnd: string;
  tierGoldBorder: string;
  tierGoldText: string;
  tierGoldSoft: string;
  tierGoldGlow: string;
  tierDiamondStart: string;
  tierDiamondEnd: string;
  tierDiamondBorder: string;
  tierDiamondText: string;
  tierDiamondSoft: string;
  tierDiamondShimmer: string;
  chartTeal: string;
  chartPink: string;
  chartIndigo: string;
  chartOrange: string;
  chartEmerald: string;
  chartSlate: string;
  inkStart: string;
  inkMid: string;
  inkEnd: string;
  onInk: string;
  onInkMuted: string;
  inkBorder: string;
  inkGlow: string;
  goldStart: string;
  goldEnd: string;
  goldBorder: string;
  goldText: string;
  goldSoft: string;
  goldOnInk: string;
  hairlineTop: string;
  navBar: string;
  navBarBorder: string;
  navIdle: string;

  /* ---------- Phase 1 additions ---------- */
  /** Bright Blue (#287BFA) — hover/selected accents, chart highlights. */
  primaryBright: string;
  /** Colored shadow for primary CTAs and hero cards. */
  primaryGlow: string;
  /** Premium 3-stop gradient: Deep Blue → Bright Blue → Sky Blue. */
  premiumGradientStart: string;
  premiumGradientMid: string;
  premiumGradientEnd: string;
  /** Top-light sheen laid over gradient buttons. */
  buttonSheen: string;
  /** Neutral shadow color tuned per theme. */
  shadowTint: string;
}

/* =========================================================
   LIGHT THEME — ELECTRIC BLUE + ARCTIC WHITE
========================================================= */

export const lightColors: ColorPalette = {
  mode: 'light',

  sceneStart: '#FFFFFF',
  sceneMid: '#F5F9FF',
  sceneEnd: '#EAF2FF',

  orbA: 'rgba(18,100,232,0.12)',
  orbB: 'rgba(40,123,250,0.10)',
  orbC: 'rgba(100,167,255,0.14)',
  orbD: 'rgba(18,100,232,0.06)',

  aiOrbStart: '#64A7FF',
  aiOrbMid: '#287BFA',
  aiOrbEnd: '#104BB5',

  primaryGradientStart: '#1264E8',
  primaryGradientEnd: '#287BFA',

  onlineGradientStart: '#1FC985',
  onlineGradientEnd: '#12A066',

  dangerGradientStart: '#F0606C',
  dangerGradientEnd: '#D63445',

  glassInnerGlow: 'rgba(255,255,255,0.92)',
  glassSheen: 'rgba(255,255,255,0.60)',
  glassSheenFade: 'rgba(255,255,255,0)',
  glassBlurTint: 'rgba(245,249,255,0.78)',
  glassClear: 'rgba(255,255,255,0.64)',
  glassFrosted: 'rgba(255,255,255,0.90)',
  glassFallback: '#FFFFFF',
  glassTile: '#F2F7FF',
  glassStrong: 'rgba(255,255,255,0.97)',
  glassSolid: '#FFFFFF',
  glassBorderLight: 'rgba(255,255,255,0.95)',
  glassBorderDim: 'rgba(201,216,236,0.85)',

  glow: '#1264E8',
  highlight: 'rgba(255,255,255,0.86)',
  transparent: 'transparent',

  glassFill: 'rgba(255,255,255,0.84)',
  glassFillStrong: 'rgba(255,255,255,0.96)',
  glassBorder: '#E7EDF5',
  glassShadow: '#14243A',

  bgGradientStart: '#FFFFFF',
  bgGradientEnd: '#F0F6FF',
  orbPowder: 'rgba(18,100,232,0.08)',

  primary: '#1264E8',
  primaryDark: '#104BB5',
  primarySoft: 'rgba(18,100,232,0.10)',
  onPrimary: '#FFFFFF',
  powderAccent: '#EAF2FF',

  inputFill: '#F2F7FF',
  inputBorder: '#C9D8EC',

  disabledBg: '#D6E4F8',
  disabledBorder: '#B4C9E8',
  disabledText: '#4F6584',

  accent: '#287BFA',
  accentHover: '#1264E8',
  accentSoft: 'rgba(40,123,250,0.12)',
  onAccent: '#FFFFFF',
  accentText: '#104BB5',

  chartBar: '#E3ECF8',
  chartYellow: '#F5A623',

  background: '#F7FAFF',
  surface: '#FFFFFF',
  surfaceTinted: '#F2F7FF',
  surfaceElevated: '#FFFFFF',

  border: '#E7EDF5',
  borderStrong: '#C9D8EC',

  textPrimary: '#14243A',
  textSecondary: '#66758A',
  // Brief value is #94A3B8, darkened slightly so captions stay readable on white.
  textMuted: '#8291A6',

  online: '#0E8A57',
  onlineDot: '#19B978',
  onlineSoft: 'rgba(25,185,120,0.13)',
  onOnline: '#FFFFFF',

  offline: '#C42B3A',
  offlineDot: '#E94B59',
  offlineSoft: 'rgba(233,75,89,0.12)',

  warning: '#A15C00',
  warningDot: '#F5A623',
  warningSoft: 'rgba(245,166,35,0.15)',

  danger: '#D63445',
  dangerDot: '#E94B59',
  dangerSoft: 'rgba(233,75,89,0.12)',
  onDanger: '#FFFFFF',

  info: '#1264E8',
  infoSoft: 'rgba(18,100,232,0.10)',

  mapWater: '#D4E5FB',
  mapPark: '#DDF0E6',
  mapRoad: '#FFFFFF',
  mapBlock: '#EEF2F8',

  overlay: 'rgba(20,36,58,0.42)',

  heroGradientStart: '#FFFFFF',
  heroGradientEnd: '#EAF2FF',

  qrForeground: '#000000',
  qrBackground: '#FFFFFF',

  sharedGradientStart: '#1264E8',
  sharedGradientEnd: '#0D9488',
  sharedAccent: '#0F766E',
  sharedSoft: 'rgba(13,148,136,0.12)',
  sharedBorder: 'rgba(13,148,136,0.36)',
  onShared: '#FFFFFF',

  tierSilverStart: '#E2E8F0',
  tierSilverEnd: '#94A3B8',
  tierSilverBorder: '#64748B',
  tierSilverText: '#334155',
  tierSilverSoft: 'rgba(148,163,184,0.22)',

  tierGoldStart: '#FDE68A',
  tierGoldEnd: '#F59E0B',
  tierGoldBorder: '#B45309',
  tierGoldText: '#3B2A06',
  tierGoldSoft: 'rgba(245,158,11,0.16)',
  tierGoldGlow: '#FBBF24',

  tierDiamondStart: '#BAE6FD',
  tierDiamondEnd: '#A78BFA',
  tierDiamondBorder: '#6366F1',
  tierDiamondText: '#1E1B4B',
  tierDiamondSoft: 'rgba(129,140,248,0.16)',
  tierDiamondShimmer: '#FFFFFF',

  chartTeal: '#0D9488',
  chartPink: '#EC4899',
  chartIndigo: '#1264E8',
  chartOrange: '#F5A623',
  chartEmerald: '#19B978',
  chartSlate: '#66758A',

  // "Ink" = the one prestige hero surface per screen → now the premium blue gradient.
  inkStart: '#0E43A6',
  inkMid: '#1264E8',
  inkEnd: '#2A7DF7',
  onInk: '#FFFFFF',
  onInkMuted: 'rgba(255,255,255,0.80)',
  inkBorder: 'rgba(255,255,255,0.20)',
  inkGlow: 'rgba(18,100,232,0.34)',

  goldStart: '#8EC0FF',
  goldEnd: '#1264E8',
  goldBorder: '#287BFA',
  goldText: '#104BB5',
  goldSoft: 'rgba(18,100,232,0.12)',
  goldOnInk: '#D4E6FF',

  hairlineTop: 'rgba(255,255,255,0.90)',

  navBar: '#FFFFFF',
  navBarBorder: '#E7EDF5',
  navIdle: '#8291A6',

  primaryBright: '#287BFA',
  primaryGlow: '#1264E8',
  premiumGradientStart: '#104BB5',
  premiumGradientMid: '#287BFA',
  premiumGradientEnd: '#64A7FF',
  buttonSheen: 'rgba(255,255,255,0.22)',
  shadowTint: '#14243A',
};

/* =========================================================
   DARK THEME — DEEP NIGHT + ELECTRIC BLUE
   Designed separately, not an inversion of light.
========================================================= */

export const darkColors: ColorPalette = {
  mode: 'dark',

  sceneStart: '#0B1220',
  sceneMid: '#0E1728',
  sceneEnd: '#121E30',

  orbA: 'rgba(75,145,255,0.10)',
  orbB: 'rgba(120,180,255,0.06)',
  orbC: 'rgba(75,145,255,0.07)',
  orbD: 'rgba(18,100,232,0.05)',

  aiOrbStart: '#78B4FF',
  aiOrbMid: '#4B91FF',
  aiOrbEnd: '#1264E8',

  primaryGradientStart: '#2F7BF0',
  primaryGradientEnd: '#4B91FF',

  onlineGradientStart: '#1FC985',
  onlineGradientEnd: '#12A066',

  dangerGradientStart: '#F0606C',
  dangerGradientEnd: '#D63445',

  glassInnerGlow: 'transparent',
  glassSheen: 'rgba(255,255,255,0.04)',
  glassSheenFade: 'rgba(255,255,255,0)',
  glassBlurTint: 'rgba(18,30,48,0.82)',
  glassClear: '#1A2940',
  glassFrosted: '#121E30',
  glassFallback: '#121E30',
  glassTile: '#1A2940',
  glassStrong: '#121E30',
  glassSolid: '#121E30',
  glassBorderLight: '#2C3F5C',
  glassBorderDim: '#263750',

  glow: '#4B91FF',
  highlight: '#1A2940',
  transparent: 'transparent',

  glassFill: '#121E30',
  glassFillStrong: '#1A2940',
  glassBorder: '#263750',
  glassShadow: '#03070E',

  bgGradientStart: '#0B1220',
  bgGradientEnd: '#121E30',
  orbPowder: 'rgba(75,145,255,0.05)',

  primary: '#4B91FF',
  primaryDark: '#2F7BF0',
  primarySoft: '#16294A',
  onPrimary: '#FFFFFF',
  powderAccent: '#16294A',

  inputFill: '#1A2940',
  inputBorder: '#334A6B',

  disabledBg: '#1A2940',
  disabledBorder: '#263750',
  disabledText: '#6F819A',

  accent: '#78B4FF',
  accentHover: '#4B91FF',
  accentSoft: '#16294A',
  onAccent: '#06142B',
  accentText: '#A9CCFF',

  chartBar: '#22344F',
  chartYellow: '#F5A623',

  background: '#0B1220',
  surface: '#121E30',
  surfaceTinted: '#1A2940',
  surfaceElevated: '#1A2940',

  border: '#263750',
  borderStrong: '#334A6B',

  textPrimary: '#F5F8FF',
  textSecondary: '#A7B5C8',
  textMuted: '#7F90A8',

  online: '#3FD69A',
  onlineDot: '#19B978',
  onlineSoft: '#0F2E26',
  onOnline: '#04140D',

  offline: '#FF8A94',
  offlineDot: '#E94B59',
  offlineSoft: '#361820',

  warning: '#FFC15A',
  warningDot: '#F5A623',
  warningSoft: '#33260F',

  danger: '#FF8A94',
  dangerDot: '#E94B59',
  dangerSoft: '#361820',
  onDanger: '#FFFFFF',

  info: '#78B4FF',
  infoSoft: '#16294A',

  mapWater: '#0F2238',
  mapPark: '#10282B',
  mapRoad: '#22344F',
  mapBlock: '#111C2D',

  overlay: 'rgba(3,7,14,0.72)',

  heroGradientStart: '#1A2940',
  heroGradientEnd: '#121E30',

  qrForeground: '#000000',
  qrBackground: '#FFFFFF',

  sharedGradientStart: '#4B91FF',
  sharedGradientEnd: '#14B8A6',
  sharedAccent: '#2DD4BF',
  sharedSoft: '#10302F',
  sharedBorder: '#2DD4BF',
  onShared: '#042F2E',

  tierSilverStart: '#6C8FB2',
  tierSilverEnd: '#3A5373',
  tierSilverBorder: '#8FB3D6',
  tierSilverText: '#E8F1FA',
  tierSilverSoft: '#1D3149',

  tierGoldStart: '#FCD34D',
  tierGoldEnd: '#D97706',
  tierGoldBorder: '#FDE68A',
  tierGoldText: '#2A1A02',
  tierGoldSoft: '#3A2A0A',
  tierGoldGlow: '#FBBF24',

  tierDiamondStart: '#7DD3FC',
  tierDiamondEnd: '#8B5CF6',
  tierDiamondBorder: '#C4B5FD',
  tierDiamondText: '#0F172A',
  tierDiamondSoft: '#221F4F',
  tierDiamondShimmer: '#E0F2FE',

  chartTeal: '#2DD4BF',
  chartPink: '#F472B6',
  chartIndigo: '#4B91FF',
  chartOrange: '#FFC15A',
  chartEmerald: '#3FD69A',
  chartSlate: '#A7B5C8',

  inkStart: '#123A8A',
  inkMid: '#1A4FB5',
  inkEnd: '#2563D6',
  onInk: '#F5F8FF',
  onInkMuted: 'rgba(245,248,255,0.78)',
  inkBorder: 'rgba(120,180,255,0.28)',
  inkGlow: 'rgba(75,145,255,0.22)',

  goldStart: '#78B4FF',
  goldEnd: '#2F7BF0',
  goldBorder: '#4B91FF',
  goldText: '#A9CCFF',
  goldSoft: '#16294A',
  goldOnInk: '#D4E6FF',

  // A faint top highlight gives dark cards real depth instead of flat slabs.
  hairlineTop: 'rgba(255,255,255,0.06)',

  navBar: '#0F1A2B',
  navBarBorder: '#1F2F47',
  navIdle: '#7F90A8',

  primaryBright: '#78B4FF',
  primaryGlow: '#2F7BF0',
  premiumGradientStart: '#123A8A',
  premiumGradientMid: '#2F7BF0',
  premiumGradientEnd: '#4B91FF',
  buttonSheen: 'rgba(255,255,255,0.14)',
  shadowTint: '#03070E',
};

/* =========================================================
   THEME HELPER
========================================================= */

export function getColors(mode: ThemeMode): ColorPalette {
  return mode === 'dark' ? darkColors : lightColors;
}

/* =========================================================
   COMPATIBILITY ALIASES (names kept so old imports still work)
========================================================= */

export const startupColors = {
  deepTwilight: '#14243A',
  brightTealBlue: '#1264E8',
  turquoiseSurf: '#287BFA',
  frostedBlue: '#EAF2FF',
  lightCyan: '#F7FAFF',
} as const;

export const brand = {
  yellow: '#1264E8',
  pressed: '#104BB5',
  cream: '#F2F7FF',
  ink: '#14243A',
  paper: '#FFFFFF',
  background: '#F7FAFF',
  muted: '#66758A',
  line: '#E7EDF5',
  surface: '#F2F7FF',
} as const;