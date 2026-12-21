import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import SceneBackdrop from '../onboarding/illustrations/SceneBackdrop';

export default function LoginHeroIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 230" preserveAspectRatio="xMidYMid meet">
      <SceneBackdrop />

      <G transform="rotate(-7 111 112)">
        <Rect x="67" y="34" width="81" height="157" rx="13" fill="#FFFFFF" stroke="#173A69" strokeWidth="4" />
        <Rect x="94" y="40" width="27" height="4" rx="2" fill="#173A69" />
        <Rect x="82" y="63" width="51" height="51" rx="25.5" fill="#E8F2FF" />
        <Circle cx="107.5" cy="88.5" r="17" fill="#1762D5" />
        <Path d="m99 88 6 6 12-13" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <Rect x="83" y="124" width="49" height="27" rx="7" fill="#F3F7FF" stroke="#BBD5FA" strokeWidth="2" />
        <Text x="107.5" y="142" textAnchor="middle" fill="#1762D5" fontSize="13" fontWeight="800">OTP</Text>
        <Rect x="94" y="172" width="28" height="4" rx="2" fill="#BBD5FA" />
      </G>

      <Path d="M181 154h136l21 23-8 28H165l-10-28Z" fill="#FFFFFF" stroke="#173A69" strokeWidth="3" strokeLinejoin="round" />
      <Path d="m201 153 18-25h60l25 26Z" fill="#CFE3FF" stroke="#173A69" strokeWidth="3" strokeLinejoin="round" />
      <Path d="M231 130v23m31-23v24" stroke="#173A69" strokeWidth="2.5" />
      <Path d="M164 184h171" stroke="#FFC107" strokeWidth="7" />
      <Path d="M308 157h17c9 0 15 8 16 18h-32Z" fill="#CFE3FF" stroke="#173A69" strokeWidth="3" />
      <Circle cx="196" cy="206" r="14" fill="#203859" />
      <Circle cx="196" cy="206" r="6" fill="#FFFFFF" />
      <Circle cx="316" cy="206" r="14" fill="#203859" />
      <Circle cx="316" cy="206" r="6" fill="#FFFFFF" />
      <Circle cx="278" cy="167" r="8" fill="#F2B98C" />
      <Path d="M271 166c1-10 16-12 19-1-4-3-10-4-19 1Z" fill="#273750" />
      <Path d="M269 181c5-7 16-7 21 0v8h-23Z" fill="#1762D5" />
      <Path d="M291 171c6-8 8-14 6-20l5-3c7 12 2 25-7 31Z" fill="#F2B98C" />
      <Path d="m298 152 2-7 4 4 5-2-1 7-5 3Z" fill="#F2B98C" />
      <Circle cx="238" cy="174" r="6" fill="#FFC107" />
      <Path d="M235 175c0-3 3-7 3-7s3 4 3 7a3 3 0 1 1-6 0Z" fill="#FFFFFF" />
      <Text x="248" y="181" fill="#173A69" fontSize="9" fontWeight="800">YellaRide</Text>

      <Path d="M47 93 55 83m-2 18 12 1m-4-21 1-9" stroke="#FFC107" strokeWidth="4" strokeLinecap="round" />
      <Path d="M158 77 166 67m-3 20 11 2m-5-21 2-9" stroke="#FFC107" strokeWidth="4" strokeLinecap="round" />
      <Path d="M47 202v-19m0 7c-8-2-10-8-10-8 7 0 10 4 10 8Zm0 3c7-2 10-8 10-8-7 0-10 4-10 8Z" fill="none" stroke="#70B18D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M345 203v-22m0 8c-9-2-12-9-12-9 8 0 12 4 12 9Zm0 4c9-2 12-9 12-9-8 0-12 4-12 9Z" fill="none" stroke="#70B18D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
