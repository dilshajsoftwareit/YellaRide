import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import SceneBackdrop from './SceneBackdrop';

export default function LiveTrackingIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid meet">
      <SceneBackdrop />
      <Rect x="103" y="19" width="139" height="234" rx="20" fill="#FFFFFF" stroke="#173A69" strokeWidth="5" />
      <Rect x="151" y="28" width="44" height="5" rx="2.5" fill="#173A69" />
      <Rect x="114" y="49" width="117" height="151" rx="10" fill="#F0F6FF" />
      <Path d="M114 93h117m-117 51h117m-78-95v151m42-151v151" stroke="#D8E6FA" strokeWidth="2" />
      <Path d="M117 169c25-25 34-7 52-34s28-17 56-55" fill="none" stroke="#1762D5" strokeWidth="6" strokeLinecap="round" strokeDasharray="1 0" />
      <Circle cx="169" cy="135" r="7" fill="#FFFFFF" stroke="#1762D5" strokeWidth="4" />
      <Path d="M204 75c0-12 16-28 16-28s16 16 16 28a16 16 0 1 1-32 0Z" fill="#FFC928" />
      <Circle cx="220" cy="74" r="5" fill="#FFFFFF" />
      <Circle cx="145" cy="175" r="19" fill="#D7E8FF" />
      <Path d="M129 176h33l6 8h-44Z" fill="#1762D5" />
      <Path d="M135 170h21l7 6h-34Z" fill="#FFFFFF" />
      <Circle cx="137" cy="185" r="4" fill="#203859" />
      <Circle cx="158" cy="185" r="4" fill="#203859" />

      <Rect x="117" y="205" width="112" height="33" rx="9" fill="#FFFFFF" stroke="#DCE8F9" strokeWidth="1.5" />
      <Circle cx="131" cy="221" r="10" fill="#FFE3C5" />
      <Circle cx="131" cy="218" r="4" fill="#B9734F" />
      <Path d="M124 229c1-6 13-6 14 0" fill="#1762D5" />
      <Text x="146" y="219" fill="#173A69" fontSize="9.5" fontWeight="700">On the way</Text>
      <Text x="146" y="231" fill="#52627A" fontSize="9">5 min away</Text>

      <Path d="M273 104c0-23 29-51 29-51s29 28 29 51a29 29 0 1 1-58 0Z" fill="#1762D5" />
      <Circle cx="302" cy="99" r="19" fill="#FFFFFF" />
      <Path d="M287 104h30l5 7h-40Z" fill="#1762D5" />
      <Path d="M293 98h18l6 6h-30Z" fill="#BBD5FA" />
      <Circle cx="293" cy="112" r="3.5" fill="#203859" />
      <Circle cx="315" cy="112" r="3.5" fill="#203859" />
      <G>
        <Circle cx="82" cy="103" r="19" fill="#E8F2FF" />
        <Path d="M69 106h27l5 6H64Z" fill="#1762D5" />
        <Path d="M75 100h15l6 6H70Z" fill="#FFFFFF" />
        <Circle cx="74" cy="113" r="3.5" fill="#203859" />
        <Circle cx="94" cy="113" r="3.5" fill="#203859" />
      </G>
    </Svg>
  );
}
