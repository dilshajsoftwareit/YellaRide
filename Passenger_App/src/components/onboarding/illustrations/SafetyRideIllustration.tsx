import Svg, { Ellipse, Circle, G, Path, Rect, Text } from 'react-native-svg';

export default function SafetyRideIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid meet">
      <Ellipse cx="183" cy="244" rx="149" ry="10" fill="#173A69" opacity={0.12} />
      <Path d="M155 35 187 47v28c0 23-14 37-32 46-18-9-32-23-32-46V47Z" fill="#0057FF" stroke="#FFFFFF" strokeWidth="4" />
      <Path d="m140 70 11 11 22-24" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />

      <Path d="M78 195Q78 177 94 174L121 169L150 134Q155 128 168 128H234Q245 128 253 137L282 170L312 178Q330 182 330 202V216Q330 230 318 230H87Z" fill="white" stroke="#0B1F3A" strokeWidth="3" />
      <Path d="M135 169L161 137H233Q240 137 246 144L268 169Z" fill="#CBE5FF" />
      <Path d="M202 136V170" stroke="#0B1F3A" strokeWidth="4" />
      <Path d="M213 169Q225 147 240 169Z" fill="#0057FF" />
      <Circle cx="226" cy="150" r="10" fill="#F2B98C" />
      <Path d="M215 153Q211 137 227 139Q235 139 237 147L223 145L219 154Z" fill="#0B1F3A" />
      <Circle cx="231" cy="150" r="1.2" fill="#0B1F3A" />
      <Path d="M243 161L250 169" stroke="#0B1F3A" strokeWidth="3" strokeLinecap="round" />
      <Path d="M230 165L244 164" stroke="#F2B98C" strokeWidth="4" strokeLinecap="round" />
      <Rect x="302" y="188" width="22" height="9" rx="4" fill="#FFC107" />
      <Path d="M98 220H317" stroke="#0057FF" strokeWidth="6" />
      {[132, 286].map(x => (
        <G key={x}>
          <Circle cx={x} cy="226" r="19" fill="#0B1F3A" />
          <Circle cx={x} cy="226" r="10" fill="#DFEBFF" />
          <Circle cx={x} cy="226" r="4" fill="#829EC7" />
        </G>
      ))}

      <Path d="M45 216c-2-22 5-42 13-54l30 2c10 14 14 31 12 52Z" fill="#FFC107" />
      <Path d="M55 165c-7-8-12-19-9-30 3-14 15-22 27-19 14 3 20 17 16 30-3 12-15 21-27 19Z" fill="#F2B98C" />
      <Path d="M45 138c-1-18 11-31 27-29 14 1 22 13 19 26l-8-5-7-10c-6 9-16 15-31 18Z" fill="#243553" />
      <Path d="M50 135c-8 12-7 28-2 37m38-37c6 7 9 17 8 27" fill="none" stroke="#243553" strokeWidth="7" strokeLinecap="round" />
      <Path d="M56 172c-8 10-13 25-15 44m43-44c8 7 13 20 15 34" fill="none" stroke="#F2B98C" strokeWidth="8" strokeLinecap="round" />
      <Rect x="88" y="185" width="18" height="28" rx="3" fill="#0B1F3A" transform="rotate(-12 88 185)" />
      <Rect x="92" y="189" width="10" height="17" rx="1" fill="#CFE3FF" transform="rotate(-12 92 189)" />
      <Circle cx="67" cy="143" r="2" fill="#203859" />
      <Path d="M70 154c3 2 6 2 9 0" fill="none" stroke="#A84D38" strokeWidth="2" strokeLinecap="round" />
      <Circle cx="173" cy="197" r="5" fill="#FFC107" />
      <Text x="183" y="202" fill="#0B1F3A" fontSize="14" fontWeight="800">YellaRide</Text>
      <Path d="M90 105 99 97m-3 18 12 2" stroke="#FFC107" strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}
