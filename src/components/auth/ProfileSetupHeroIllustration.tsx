import Svg, { Circle, Path, Rect, Text } from 'react-native-svg';
import SceneBackdrop from '../onboarding/illustrations/SceneBackdrop';

export default function ProfileSetupHeroIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="xMidYMid meet">
      <SceneBackdrop />

      <Path d="M56 45c0-7 6-13 13-13h112c7 0 13 6 13 13v113c0 7-6 13-13 13H69c-7 0-13-6-13-13Z" fill="#FFFFFF" stroke="#1762D5" strokeWidth="4" />
      <Rect x="99" y="27" width="51" height="13" rx="6.5" fill="#1762D5" />
      <Circle cx="125" cy="33.5" r="3" fill="#FFFFFF" />
      <Circle cx="105" cy="81" r="23" fill="#E8F2FF" />
      <Circle cx="105" cy="74" r="8" fill="#1762D5" />
      <Path d="M89 96c2-13 30-13 32 0" fill="#1762D5" />
      <Rect x="139" y="67" width="34" height="6" rx="3" fill="#BBD5FA" />
      <Rect x="139" y="80" width="27" height="6" rx="3" fill="#D6E6FF" />
      <Rect x="80" y="119" width="98" height="7" rx="3.5" fill="#D6E6FF" />
      <Rect x="80" y="134" width="76" height="7" rx="3.5" fill="#D6E6FF" />
      <Circle cx="182" cy="143" r="20" fill="#1762D5" stroke="#FFFFFF" strokeWidth="4" />
      <Path d="m173 143 6 6 12-13" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />

      <Path d="M199 145h119l18 19-8 26H184l-8-24Z" fill="#FFFFFF" stroke="#173A69" strokeWidth="3" strokeLinejoin="round" />
      <Path d="m215 145 16-23h51l23 24Z" fill="#CFE3FF" stroke="#173A69" strokeWidth="3" strokeLinejoin="round" />
      <Path d="M238 123v22m29-22v23" stroke="#173A69" strokeWidth="2.5" />
      <Path d="M184 171h159" stroke="#FFC107" strokeWidth="7" />
      <Path d="M299 149h21c8 2 13 8 14 18h-35Z" fill="#CFE3FF" stroke="#173A69" strokeWidth="3" />
      <Circle cx="215" cy="192" r="13" fill="#203859" />
      <Circle cx="215" cy="192" r="6" fill="#FFFFFF" />
      <Circle cx="318" cy="192" r="13" fill="#203859" />
      <Circle cx="318" cy="192" r="6" fill="#FFFFFF" />
      <Circle cx="274" cy="157" r="7" fill="#F2B98C" />
      <Path d="M268 156c1-8 14-10 17-1-4-3-9-3-17 1Z" fill="#273750" />
      <Path d="M266 169c5-6 13-6 18 0v7h-20Z" fill="#1762D5" />
      <Circle cx="249" cy="160" r="5" fill="#FFC107" />
      <Path d="M247 161c0-2 2-5 2-5s2 3 2 5a2 2 0 1 1-4 0Z" fill="#FFFFFF" />
      <Text x="258" y="166" fill="#173A69" fontSize="8.5" fontWeight="800">YellaRide</Text>
      <Path d="M31 187v-20m0 7c-9-2-12-9-12-9 8 0 12 4 12 9Zm0 4c9-2 12-9 12-9-8 0-12 4-12 9Z" fill="none" stroke="#70B18D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M350 191v-24m0 8c-10-2-13-10-13-10 9 0 13 4 13 10Zm0 4c10-2 13-10 13-10-9 0-13 4-13 10Z" fill="none" stroke="#70B18D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
