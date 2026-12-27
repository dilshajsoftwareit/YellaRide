import Svg, { Ellipse, G, Circle, Path, Rect, Text } from 'react-native-svg';

export default function LanguageSupportIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid meet">
      <Ellipse cx="180" cy="257" rx="91" ry="10" fill="#173A69" opacity={0.12} />
      <Rect x="111" y="23" width="138" height="232" rx="20" fill="#FFFFFF" stroke="#0B1F3A" strokeWidth="5" />
      <Rect x="157" y="32" width="46" height="5" rx="2.5" fill="#0B1F3A" />
      <Text x="180" y="61" textAnchor="middle" fill="#0B1F3A" fontSize="13" fontWeight="700">YellaRide Help</Text>
      <Rect x="125" y="74" width="102" height="48" rx="12" fill="#EAF2FF" />
      <Circle cx="141" cy="91" r="7" fill="#0057FF" />
      <Path d="M138 91h6m-3-3v6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
      <Text x="153" y="91" fill="#243A5D" fontSize="9" fontWeight="600">How can we</Text>
      <Text x="153" y="104" fill="#243A5D" fontSize="9" fontWeight="600">help you today?</Text>
      <Rect x="164" y="129" width="72" height="28" rx="13" fill="#0057FF" />
      <Path d="M216 150h16v13Z" fill="#0057FF" />
      <Text x="200" y="148" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="700">Hello!</Text>
      {['English', 'తెలుగు', 'हिन्दी'].map((label, i) => (
        <G key={label} transform={`translate(0 ${i * 26})`}>
          <Rect x="125" y="167" width="110" height="23" rx="11" fill={['#EAF2FF', '#FFF1BF', '#FFEAF2'][i]} />
          <Text x="180" y="183" textAnchor="middle" fill="#0B1F3A" fontSize="12" fontWeight="700">{label}</Text>
        </G>
      ))}

      <Path d="M58 120h25a10 10 0 0 1 10 10v18a10 10 0 0 1-10 10H71l-9 7v-7h-4a10 10 0 0 1-10-10v-18a10 10 0 0 1 10-10Z" fill="#FFFFFF" stroke="#BBD5FA" strokeWidth="2" />
      <Circle cx="62" cy="139" r="3" fill="#0057FF" />
      <Circle cx="72" cy="139" r="3" fill="#0057FF" />
      <Circle cx="82" cy="139" r="3" fill="#0057FF" />

      <Path d="M279 161h29a10 10 0 0 1 10 10v15a10 10 0 0 1-10 10h-13l-9 7v-7h-7a10 10 0 0 1-10-10v-15a10 10 0 0 1 10-10Z" fill="#FFF1BE" />
      <Path d="M284 177h17m-17 7h11" stroke="#B17A00" strokeWidth="2.5" strokeLinecap="round" />
      <Circle cx="285" cy="89" r="19" fill="#DCEBFF" />
      <Path d="m276 89 6 6 12-13" fill="none" stroke="#0057FF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
