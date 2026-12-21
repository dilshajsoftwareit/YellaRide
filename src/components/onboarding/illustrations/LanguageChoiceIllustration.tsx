import Svg, { Circle, Ellipse, G, Path, Text } from 'react-native-svg';
import SceneBackdrop from './SceneBackdrop';

export default function LanguageChoiceIllustration() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 360 250"
      preserveAspectRatio="xMidYMid meet"
      accessibilityLabel="A rider and driver greeting each other in different languages"
    >
      <SceneBackdrop />

      <Path d="M75 69h52a13 13 0 0 1 13 13v24a13 13 0 0 1-13 13h-26l-15 12v-12h-11a13 13 0 0 1-13-13V82a13 13 0 0 1 13-13Z" fill="#FFFFFF" stroke="#BBD5FA" strokeWidth="2" />
      <Text x="101" y="101" textAnchor="middle" fill="#0050C8" fontSize="22" fontWeight="700">A</Text>
      <Path d="M236 48h57a13 13 0 0 1 13 13v25a13 13 0 0 1-13 13h-10l-13 11V99h-34a13 13 0 0 1-13-13V61a13 13 0 0 1 13-13Z" fill="#FFF3D6" />
      <Text x="264" y="82" textAnchor="middle" fill="#0F1A3A" fontSize="21" fontWeight="700">అ</Text>

      <Ellipse cx="184" cy="219" rx="131" ry="12" fill="#BBD5FA" />
      <Path d="M88 208c5-28 15-48 38-54l32-2c16 3 28 17 31 39l3 17Z" fill="#FFC107" />
      <Circle cx="139" cy="122" r="31" fill="#F2B68E" />
      <Path d="M108 126c0-34 19-51 37-51 22 0 36 20 34 48l-8-7-8-20c-11 13-28 21-55 21Z" fill="#243A5D" />
      <Circle cx="130" cy="126" r="2.5" fill="#173A69" />
      <Circle cx="151" cy="126" r="2.5" fill="#173A69" />
      <Path d="M134 140c5 4 11 4 16 0" fill="none" stroke="#A45645" strokeWidth="2.5" strokeLinecap="round" />
      <Path d="M119 173h42m-31-1 14 29" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity={0.85} />

      <Path d="M183 192h125l17 16h-171Z" fill="#0756C4" />
      <Path d="M194 160h76l32 32H179Z" fill="#FFFFFF" stroke="#173A69" strokeWidth="4" strokeLinejoin="round" />
      <Path d="M206 165h31v22h-43Zm37 0h24l21 22h-45Z" fill="#D9EBFF" stroke="#173A69" strokeWidth="2.5" strokeLinejoin="round" />
      <Path d="M185 194h128" stroke="#FFC107" strokeWidth="5" />
      <Circle cx="202" cy="207" r="12" fill="#203859" />
      <Circle cx="202" cy="207" r="5" fill="#FFFFFF" />
      <Circle cx="300" cy="207" r="12" fill="#203859" />
      <Circle cx="300" cy="207" r="5" fill="#FFFFFF" />
      <Circle cx="274" cy="145" r="20" fill="#F2B68E" />
      <Path d="M254 146c1-25 38-31 42-1l-9-9c-9 5-19 6-33 10Z" fill="#243A5D" />
      <Path d="M251 184c2-17 10-25 23-26 12 1 21 9 23 26Z" fill="#0050C8" />
      <Path d="M338 134a17 17 0 1 1-34 0 17 17 0 0 1 34 0Z" fill="#0050C8" />
      <Path d="M317 134h8m-4-4v8" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <G fill="#FFC107">
        <Circle cx="62" cy="155" r="3" />
        <Circle cx="327" cy="106" r="3" />
      </G>
    </Svg>
  );
}
