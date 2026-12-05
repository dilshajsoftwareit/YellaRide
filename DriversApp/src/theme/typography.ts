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
    fontSize: moderateScale(48),
    lineHeight: moderateScale(54),
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.2,
  } satisfies TextStyle,
  display: {
    fontFamily,
    fontSize: moderateScale(28),
    lineHeight: moderateScale(34),
    fontWeight: '700',
    letterSpacing: -0.5,
  } satisfies TextStyle,
  sectionTitle: {
    fontFamily,
    fontSize: moderateScale(18),
    lineHeight: moderateScale(24),
    fontWeight: '700',
    letterSpacing: -0.2,
  } satisfies TextStyle,
  title: {
    fontFamily,
    fontSize: moderateScale(17),
    lineHeight: moderateScale(23),
    fontWeight: '600',
    letterSpacing: -0.15,
  } satisfies TextStyle,
  subtitle: {
    fontFamily,
    fontSize: moderateScale(18),
    lineHeight: moderateScale(24),
    fontWeight: '700',
    letterSpacing: -0.2,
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
    fontWeight: '600',
  } satisfies TextStyle,
  caption: {
    fontFamily,
    fontSize: moderateScale(12),
    lineHeight: moderateScale(16),
    fontWeight: '500',
  } satisfies TextStyle,
  largeNumber: {
    fontFamily,
    fontSize: moderateScale(40),
    lineHeight: moderateScale(46),
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.8,
  } satisfies TextStyle,
  mediumNumber: {
    fontFamily,
    fontSize: moderateScale(20),
    lineHeight: moderateScale(26),
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  } satisfies TextStyle,
} as const;
