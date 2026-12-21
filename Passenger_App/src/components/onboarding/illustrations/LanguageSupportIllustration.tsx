import Svg, { Circle, Path, Rect, Text } from 'react-native-svg';
import SceneBackdrop from './SceneBackdrop';

export default function LanguageSupportIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid meet">
      <SceneBackdrop />
      <Rect x="111" y="23" width="138" height="232" rx="20" fill="#FFFFFF" stroke="#173A69" strokeWidth="5" />
      <Rect x="157" y="32" width="46" height="5" rx="2.5" fill="#173A69" />
      <Text x="180" y="61" textAnchor="middle" fill="#173A69" fontSize="13" fontWeight="700">YellaRide Help</Text>
      <Rect x="125" y="74" width="102" height="48" rx="12" fill="#EAF2FF" />
      <Circle cx="141" cy="91" r="7" fill="#1762D5" />
      <Path d="M138 91h6m-3-3v6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
      <Text x="153" y="91" fill="#243A5D" fontSize="9" fontWeight="600">How can we</Text>
      <Text x="153" y="104" fill="#243A5D" fontSize="9" fontWeight="600">help you today?</Text>
      <Path d="M191 137h24v30h-24l-8 7v-7h-3v-22a8 8 0 0 1 8-8Z" fill="#1762D5" />
      <Text x="202" y="157" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">Hello!</Text>
      <Text x="180" y="190" textAnchor="middle" fill="#52627A" fontSize="10" fontWeight="600">Choose your language</Text>
      <Rect x="126" y="198" width="108" height="20" rx="10" fill="#F0F6FF" />
      <Text x="180" y="212" textAnchor="middle" fill="#1762D5" fontSize="9" fontWeight="700">English</Text>
      <Rect x="126" y="222" width="108" height="20" rx="10" fill="#FFF4CE" />
      <Text x="180" y="236" textAnchor="middle" fill="#173A69" fontSize="9" fontWeight="700">తెలుగు   •   हिन्दी</Text>

      <Path d="M58 120h25a10 10 0 0 1 10 10v18a10 10 0 0 1-10 10H71l-9 7v-7h-4a10 10 0 0 1-10-10v-18a10 10 0 0 1 10-10Z" fill="#FFFFFF" stroke="#BBD5FA" strokeWidth="2" />
      <Circle cx="62" cy="139" r="3" fill="#1762D5" />
      <Circle cx="72" cy="139" r="3" fill="#1762D5" />
      <Circle cx="82" cy="139" r="3" fill="#1762D5" />

      <Path d="M279 161h29a10 10 0 0 1 10 10v15a10 10 0 0 1-10 10h-13l-9 7v-7h-7a10 10 0 0 1-10-10v-15a10 10 0 0 1 10-10Z" fill="#FFF1BE" />
      <Path d="M284 177h17m-17 7h11" stroke="#B17A00" strokeWidth="2.5" strokeLinecap="round" />
      <Circle cx="285" cy="89" r="19" fill="#DCEBFF" />
      <Path d="m276 89 6 6 12-13" fill="none" stroke="#1762D5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
