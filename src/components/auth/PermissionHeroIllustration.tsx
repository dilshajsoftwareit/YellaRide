import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import SceneBackdrop from '../onboarding/illustrations/SceneBackdrop';

type Props = { variant: 'location' | 'notifications' };

export default function PermissionHeroIllustration({ variant }: Props) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 260" preserveAspectRatio="xMidYMid meet">
      <SceneBackdrop />

      <G transform="rotate(-7 120 137)">
        <Rect x="62" y="46" width="104" height="169" rx="16" fill="#FFFFFF" stroke="#173A69" strokeWidth="4" />
        <Rect x="95" y="53" width="38" height="5" rx="2.5" fill="#173A69" />
        {variant === 'location' ? (
          <>
            <Rect x="70" y="67" width="88" height="137" rx="8" fill="#F4F8FF" />
            <Path d="m73 105 27-25 25 14 29-20m-81 67 21-16 19 8 20-21 25 9m-85 28 20-12 16 9 23-19 26 10" fill="none" stroke="#C9DCF7" strokeWidth="3" />
            <Path d="m81 68 19 31m33 13 24 24m-59 31 16 36m-42-78 24 7m34-37 18-1" fill="none" stroke="#D8E6FA" strokeWidth="2" />
            <Rect x="74" y="91" width="80" height="24" rx="7" fill="#FFFFFF" stroke="#D7E4F6" />
            <Text x="114" y="106" textAnchor="middle" fill="#173A69" fontSize="7.5" fontWeight="700">Your Pickup Location</Text>
            <Circle cx="116" cy="151" r="24" fill="#1762D5" opacity={0.12} />
            <Circle cx="116" cy="151" r="15" fill="#1762D5" opacity={0.2} />
            <Path d="M105 149c0-7 5-12 11-12s11 5 11 12c0 9-11 21-11 21s-11-12-11-21Z" fill="#1762D5" />
            <Circle cx="116" cy="149" r="4" fill="#FFFFFF" />
          </>
        ) : (
          <>
            <Rect x="70" y="67" width="88" height="137" rx="8" fill="#F4F8FF" />
            <Rect x="77" y="91" width="74" height="68" rx="10" fill="#FFFFFF" stroke="#D7E4F6" strokeWidth="2" />
            <Circle cx="91" cy="106" r="9" fill="#EAF1FD" />
            <Path d="M87 106h8m-4-4v8" stroke="#1762D5" strokeWidth="1.8" strokeLinecap="round" />
            <Text x="104" y="104" fill="#173A69" fontSize="6.8" fontWeight="800">Pickup reminder</Text>
            <Text x="84" y="125" fill="#5F6B7A" fontSize="6.2">Your ride arrives</Text>
            <Text x="84" y="135" fill="#5F6B7A" fontSize="6.2">in 5 min</Text>
            <Rect x="84" y="147" width="58" height="5" rx="2.5" fill="#DCEAFF" />
            <Rect x="84" y="157" width="43" height="5" rx="2.5" fill="#E8F2FF" />
            <Path d="M84 178h57" stroke="#DCEAFF" strokeWidth="5" strokeLinecap="round" />
          </>
        )}
      </G>

      {variant === 'location' ? (
        <>
          <Path d="M210 104c0-23 18-41 41-41s41 18 41 41c0 31-41 77-41 77s-41-46-41-77Z" fill="#FFC107" />
          <Circle cx="251" cy="103" r="13" fill="#FFFFFF" />
        </>
      ) : (
        <>
          <Circle cx="246" cy="112" r="42" fill="#1762D5" />
          <Path d="M228 117c0-13 7-21 18-21s18 8 18 21v11l7 8v4h-50v-4l7-8Z" fill="#FFFFFF" />
          <Circle cx="246" cy="147" r="4" fill="#FFFFFF" />
          <Circle cx="275" cy="82" r="10" fill="#FFC107" stroke="#FFFFFF" strokeWidth="3" />
        </>
      )}

      <Path d="M183 184h138l20 23-8 28H167l-10-28Z" fill="#FFFFFF" stroke="#173A69" strokeWidth="3" strokeLinejoin="round" />
      <Path d="m202 183 18-25h59l25 26Z" fill="#CFE3FF" stroke="#173A69" strokeWidth="3" strokeLinejoin="round" />
      <Path d="M232 159v24m31-24v25" stroke="#173A69" strokeWidth="2.5" />
      <Path d="M166 213h171" stroke="#FFC107" strokeWidth="7" />
      <Path d="M309 187h16c9 0 15 8 16 18h-32Z" fill="#CFE3FF" stroke="#173A69" strokeWidth="3" />
      <Circle cx="198" cy="236" r="14" fill="#203859" />
      <Circle cx="198" cy="236" r="6" fill="#FFFFFF" />
      <Circle cx="317" cy="236" r="14" fill="#203859" />
      <Circle cx="317" cy="236" r="6" fill="#FFFFFF" />
      <Circle cx="278" cy="198" r="8" fill="#F2B98C" />
      <Path d="M271 197c1-10 16-12 19-1-4-3-10-4-19 1Z" fill="#273750" />
      <Path d="M269 212c5-7 16-7 21 0v8h-23Z" fill="#1762D5" />
      <Circle cx="238" cy="205" r="6" fill="#FFC107" />
      <Path d="M235 206c0-3 3-7 3-7s3 4 3 7a3 3 0 1 1-6 0Z" fill="#FFFFFF" />
      <Text x="248" y="212" fill="#173A69" fontSize="9" fontWeight="800">YellaRide</Text>
      <Path d="M35 220v-22m0 8c-9-2-12-9-12-9 8 0 12 4 12 9Zm0 4c9-2 12-9 12-9-8 0-12 4-12 9Z" fill="none" stroke="#70B18D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M345 219v-22m0 8c-9-2-12-9-12-9 8 0 12 4 12 9Zm0 4c9-2 12-9 12-9-8 0-12 4-12 9Z" fill="none" stroke="#70B18D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M31 74 40 63m-2 21 12 1m-6-20 1-10" stroke="#FFC107" strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}
