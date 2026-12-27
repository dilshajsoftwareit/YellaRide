import Svg, { Ellipse, Circle, G, Path, Rect, Text } from 'react-native-svg';

export default function TransparentFareIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid meet">
      <Ellipse cx="180" cy="257" rx="91" ry="10" fill="#173A69" opacity={0.12} />
      <Circle cx="184" cy="149" r="104" fill="#FFF1B9" />
      <Rect x="112" y="30" width="137" height="221" rx="19" fill="#FFFFFF" stroke="#0B1F3A" strokeWidth="5" />
      <Rect x="157" y="39" width="45" height="5" rx="2.5" fill="#0B1F3A" />
      <Rect x="126" y="59" width="109" height="71" rx="12" fill="#F2F7FF" />
      <Circle cx="180" cy="74" r="8" fill="#B5E5D2" />
      <Path d="m176 74 3 3 5-6" fill="none" stroke="#238C68" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Text x="180" y="99" textAnchor="middle" fill="#52627A" fontSize="13" fontWeight="600">Trip Fare</Text>
      <Text x="180" y="121" textAnchor="middle" fill="#132B4E" fontSize="23" fontWeight="800">₹120</Text>

      <G>
        <Rect x="126" y="140" width="109" height="28" rx="8" fill="#FFFFFF" />
        <Circle cx="139" cy="154" r="7" fill="#E0F3EB" />
        <Path d="m136 154 2 2 4-5" fill="none" stroke="#238C68" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <Text x="151" y="158" fill="#243A5D" fontSize="9.5" fontWeight="600">No hidden charges</Text>
        <Rect x="126" y="172" width="109" height="28" rx="8" fill="#FFFFFF" />
        <Circle cx="139" cy="186" r="7" fill="#E0F3EB" />
        <Path d="m136 186 2 2 4-5" fill="none" stroke="#238C68" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <Text x="151" y="190" fill="#243A5D" fontSize="9.5" fontWeight="600">Fare breakdown</Text>
        <Rect x="126" y="204" width="109" height="28" rx="8" fill="#FFFFFF" />
        <Circle cx="139" cy="218" r="7" fill="#E0F3EB" />
        <Path d="m136 218 2 2 4-5" fill="none" stroke="#238C68" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <Text x="151" y="222" fill="#243A5D" fontSize="9.5" fontWeight="600">Pay securely</Text>
      </G>

      <Circle cx="274" cy="78" r="37" fill="#F2B300" />
      <Circle cx="274" cy="78" r="30" fill="#FFC107" stroke="#E9A900" strokeWidth="2" />
      <Text x="274" y="89" textAnchor="middle" fill="#FFFFFF" fontSize="31" fontWeight="800">₹</Text>
      <Path d="M57 230h44l9 9H47Z" fill="#0057FF" />
      <Path d="M63 224h24l10 7H56Z" fill="#D9EAFF" />
      <Circle cx="62" cy="239" r="5" fill="#203859" />
      <Circle cx="96" cy="239" r="5" fill="#203859" />
      <Path d="M293 211v-18m0 7c-8-2-10-8-10-8 7 0 10 4 10 8Zm0 3c7-2 10-8 10-8-7 0-10 4-10 8Z" fill="none" stroke="#67A987" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M87 73 96 65m-5 18 12 1" stroke="#FFC107" strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}
