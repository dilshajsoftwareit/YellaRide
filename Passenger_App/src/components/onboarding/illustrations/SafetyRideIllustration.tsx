import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import SceneBackdrop from './SceneBackdrop';

export default function SafetyRideIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid meet">
      <SceneBackdrop />
      <Path d="M155 35 187 47v28c0 23-14 37-32 46-18-9-32-23-32-46V47Z" fill="#1762D5" stroke="#FFFFFF" strokeWidth="4" />
      <Path d="m140 70 11 11 22-24" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />

      <Path d="M104 174h200l21 24-7 32H89l-9-29Z" fill="#FFFFFF" stroke="#173A69" strokeWidth="3" strokeLinejoin="round" />
      <Path d="m127 173 17-28h95l28 28Z" fill="#CFE3FF" stroke="#173A69" strokeWidth="3" strokeLinejoin="round" />
      <Path d="M154 148v24m54-24v24" stroke="#173A69" strokeWidth="2.5" />
      <Path d="M269 153c13 2 22 12 23 23h-26v-23Z" fill="#CFE3FF" stroke="#173A69" strokeWidth="3" />
      <Circle cx="122" cy="228" r="16" fill="#203859" />
      <Circle cx="122" cy="228" r="7" fill="#E9F2FF" />
      <Circle cx="292" cy="228" r="16" fill="#203859" />
      <Circle cx="292" cy="228" r="7" fill="#E9F2FF" />

      <G>
        <Circle cx="268" cy="151" r="13" fill="#F2B98C" />
        <Path d="M255 149c1-14 25-18 29 0-7-5-16-6-29 0Z" fill="#26354D" />
        <Path d="M258 166c7-5 15-5 22 0l8 13h-39Z" fill="#1762D5" />
        <Path d="M282 169c7-8 9-16 7-22l5-3c7 12 1 26-8 32Z" fill="#F2B98C" />
        <Path d="m288 145 2-8 4 5 5-2-1 7-5 3Z" fill="#F2B98C" />
      </G>

      <Path d="M45 216c-2-22 5-42 13-54l30 2c10 14 14 31 12 52Z" fill="#FFC928" />
      <Path d="M55 165c-7-8-12-19-9-30 3-14 15-22 27-19 14 3 20 17 16 30-3 12-15 21-27 19Z" fill="#F2B98C" />
      <Path d="M45 138c-1-18 11-31 27-29 14 1 22 13 19 26l-8-5-7-10c-6 9-16 15-31 18Z" fill="#243553" />
      <Path d="M50 135c-8 12-7 28-2 37m38-37c6 7 9 17 8 27" fill="none" stroke="#243553" strokeWidth="7" strokeLinecap="round" />
      <Path d="M56 172c-8 10-13 25-15 44m43-44c8 7 13 20 15 34" fill="none" stroke="#F2B98C" strokeWidth="8" strokeLinecap="round" />
      <Rect x="88" y="185" width="18" height="28" rx="3" fill="#173A69" transform="rotate(-12 88 185)" />
      <Rect x="92" y="189" width="10" height="17" rx="1" fill="#CFE3FF" transform="rotate(-12 92 189)" />
      <Circle cx="67" cy="143" r="2" fill="#203859" />
      <Path d="M70 154c3 2 6 2 9 0" fill="none" stroke="#A84D38" strokeWidth="2" strokeLinecap="round" />
      <Path d="M208 210h38" stroke="#1762D5" strokeWidth="2" strokeLinecap="round" />
      <Circle cx="203" cy="210" r="3" fill="#FFC928" />
      <Text x="195" y="221" fill="#173A69" fontSize="10" fontWeight="700">YellaRide</Text>
      <Path d="M90 105 99 97m-3 18 12 2" stroke="#FFC928" strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}
