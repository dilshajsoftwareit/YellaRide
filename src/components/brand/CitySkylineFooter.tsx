import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

type Props = { variant?: 'default' | 'splash' };

export default function CitySkylineFooter({ variant = 'default' }: Props) {
  const palette = variant === 'splash'
    ? {
        hillBack: 'rgba(255,255,255,0.10)',
        hillMiddle: 'rgba(255,255,255,0.13)',
        hillFront: 'rgba(255,255,255,0.17)',
        buildings: 'rgba(255,255,255,0.18)',
        windows: 'rgba(255,255,255,0.42)',
        road: 'rgba(255,255,255,0.42)',
        palms: 'rgba(255,255,255,0.24)',
        shadow: 'rgba(255,255,255,0.20)',
        car: 'rgba(255,255,255,0.78)',
        carRoof: 'rgba(255,255,255,0.82)',
        glass: 'rgba(255,255,255,0.46)',
        wheel: 'rgba(255,255,255,0.55)',
        wheelCenter: '#0A5BD8',
        accent: '#FFC107',
        pinCenter: '#0A5BD8',
      }
    : {
        hillBack: '#EEF5FF',
        hillMiddle: '#DCEAFF',
        hillFront: '#BBD5FF',
        buildings: '#ABC9F1',
        windows: '#F8FBFF',
        road: '#FFFFFF',
        palms: '#8CB6F2',
        shadow: '#99B9E9',
        car: '#0756C4',
        carRoof: '#FFFFFF',
        glass: '#B8D5FA',
        wheel: '#203859',
        wheelCenter: '#FFFFFF',
        accent: '#FFC107',
        pinCenter: '#FFFFFF',
      };

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 390 112"
      preserveAspectRatio="xMidYMax meet"
      accessibilityLabel="City skyline with a YellaRide car"
    >
      <Path d="M0 43c38-25 66-23 101 0 28 18 51 18 82 0 33-20 62-18 96 1 34 19 70 17 111-5v73H0Z" fill={palette.hillBack} />
      <Path d="M0 66c42-19 73-16 108 2 38 20 68 18 103-1 35-20 67-19 101 0 27 15 52 16 78 7v38H0Z" fill={palette.hillMiddle} />
      <Path d="M0 91c57-11 95-7 139 4 41 10 84 8 127-1 47-10 82-8 124 1v17H0Z" fill={palette.hillFront} />
      <G fill={palette.buildings}>
        <Rect x="18" y="52" width="17" height="38" rx="1" />
        <Rect x="40" y="62" width="22" height="29" rx="1" />
        <Rect x="67" y="56" width="13" height="35" rx="1" />
        <Rect x="317" y="54" width="18" height="37" rx="1" />
        <Rect x="340" y="63" width="21" height="29" rx="1" />
        <Rect x="365" y="57" width="15" height="35" rx="1" />
      </G>
      <G fill={palette.windows}>
        <Rect x="22" y="58" width="4" height="5" rx="1" />
        <Rect x="22" y="68" width="4" height="5" rx="1" />
        <Rect x="46" y="68" width="5" height="5" rx="1" />
        <Rect x="322" y="60" width="5" height="5" rx="1" />
        <Rect x="322" y="70" width="5" height="5" rx="1" />
        <Rect x="346" y="69" width="5" height="5" rx="1" />
      </G>
      <Path d="M0 102c69-16 123 1 185 4 67 3 127-18 205-4" fill="none" stroke={palette.road} strokeWidth="3" strokeDasharray="12 10" />
      <Path d="M91 94V73m0 8c-9-2-12-9-12-9 8 0 12 4 12 9Zm0 4c9-2 12-9 12-9-8 0-12 4-12 9Z" fill="none" stroke={palette.palms} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M112 98V70m0 8c-11-2-14-10-14-10 9 0 14 4 14 10Zm0 5c11-2 14-10 14-10-9 0-14 4-14 10Z" fill="none" stroke={palette.palms} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <Ellipse cx="224" cy="99" rx="35" ry="3" fill={palette.shadow} />
      <Path d="M194 83h42l10 11h-59Z" fill={palette.car} />
      <Path d="M202 76h22l12 10h-44Z" fill={palette.carRoof} />
      <Path d="M201 77h22l8 7h-35Z" fill={palette.glass} />
      <Path d="M235 84h9l7 10h-13Z" fill={palette.accent} />
      <Circle cx="202" cy="95" r="5" fill={palette.wheel} />
      <Circle cx="235" cy="95" r="5" fill={palette.wheel} />
      <Circle cx="202" cy="95" r="2" fill={palette.wheelCenter} />
      <Circle cx="235" cy="95" r="2" fill={palette.wheelCenter} />
      <Path d="M214 65c0-7 10-18 10-18s10 11 10 18a10 10 0 1 1-20 0Z" fill={palette.accent} />
      <Circle cx="224" cy="64" r="3" fill={palette.pinCenter} />
    </Svg>
  );
}
