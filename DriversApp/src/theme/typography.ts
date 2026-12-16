import { Platform, TextStyle } from 'react-native';

import { moderateScale } from './responsive';

export const MAX_FONT_SCALE_DENSE = 1.55;
export const MAX_FONT_SCALE_BODY = 1.75;

const fontFamily = Platform.select({
  web: '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif',
  default: undefined,
});

export const typography = {
  heroNumber: {
    fontFamily,
    fontSize: moderateScale(42),
    lineHeight: moderateScale(48),
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.2,
  } satisfies TextStyle,
  display: {
    fontFamily,
    fontSize: moderateScale(28),
    lineHeight: moderateScale(34),
    fontWeight: '600',
    letterSpacing: -0.6,
  } satisfies TextStyle,
  sectionTitle: {
    fontFamily,
    fontSize: moderateScale(18),
    lineHeight: moderateScale(24),
    fontWeight: '600',
    letterSpacing: -0.3,
  } satisfies TextStyle,
  title: {
    fontFamily,
    fontSize: moderateScale(17),
    lineHeight: moderateScale(23),
    fontWeight: '600',
    letterSpacing: -0.2,
  } satisfies TextStyle,
  subtitle: {
    fontFamily,
    fontSize: moderateScale(16),
    lineHeight: moderateScale(22),
    fontWeight: '600',
    letterSpacing: -0.1,
  } satisfies TextStyle,
  label: {
    fontFamily,
    fontSize: moderateScale(13),
    lineHeight: moderateScale(18),
    fontWeight: '500',
  } satisfies TextStyle,
  body: {
    fontFamily,
    fontSize: moderateScale(14),
    lineHeight: moderateScale(20),
    fontWeight: '400',
  } satisfies TextStyle,
  bodyStrong: {
    fontFamily,
    fontSize: moderateScale(14),
    lineHeight: moderateScale(20),
    fontWeight: '500',
  } satisfies TextStyle,
  caption: {
    fontFamily,
    fontSize: moderateScale(12),
    lineHeight: moderateScale(17),
    fontWeight: '500',
  } satisfies TextStyle,
  largeNumber: {
    fontFamily,
    fontSize: moderateScale(34),
    lineHeight: moderateScale(40),
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.8,
  } satisfies TextStyle,
  mediumNumber: {
    fontFamily,
    fontSize: moderateScale(20),
    lineHeight: moderateScale(26),
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  } satisfies TextStyle,

  /* ---------- Phase 1 additions ---------- */
  /** Small uppercase label above a section or metric ("TODAY", "ONLINE FOR"). */
  overline: {
    fontFamily,
    fontSize: moderateScale(11),
    lineHeight: moderateScale(14),
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  } satisfies TextStyle,
  /** Button labels. */
  button: {
    fontFamily,
    fontSize: moderateScale(16),
    lineHeight: moderateScale(21),
    fontWeight: '600',
    letterSpacing: -0.1,
  } satisfies TextStyle,
  /** Compact button labels. */
  buttonCompact: {
    fontFamily,
    fontSize: moderateScale(14),
    lineHeight: moderateScale(18),
    fontWeight: '600',
  } satisfies TextStyle,
  /** Small numbers in stat tiles and chips (₹, km, mins). */
  smallNumber: {
    fontFamily,
    fontSize: moderateScale(15),
    lineHeight: moderateScale(20),
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  } satisfies TextStyle,
} as const;
