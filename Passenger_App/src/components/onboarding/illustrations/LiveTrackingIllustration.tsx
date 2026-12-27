import { useEffect } from 'react';
import Animated, { cancelAnimation, useAnimatedProps, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, Circle, G, Path, Rect, Text } from 'react-native-svg';

const MovingCar = Animated.createAnimatedComponent(G);

export default function LiveTrackingIllustration({ motion }: { motion: boolean }) {
  const travel = useSharedValue(0);
  useEffect(() => {
    travel.value = motion ? withRepeat(withTiming(1, { duration: 3400 }), -1, true) : 0.45;
    return () => cancelAnimation(travel);
  }, [motion, travel]);
  const carProps = useAnimatedProps(() => ({
    opacity: 1,
    matrix: [1, 0, 0, 1, -10 + travel.value * 58, -17 - travel.value * 43],
  }));
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid meet">
      <Ellipse cx="180" cy="257" rx="91" ry="10" fill="#173A69" opacity={0.12} />
      <Rect x="103" y="19" width="139" height="234" rx="20" fill="#FFFFFF" stroke="#0B1F3A" strokeWidth="5" />
      <Rect x="151" y="28" width="44" height="5" rx="2.5" fill="#0B1F3A" />
      <Rect x="114" y="49" width="117" height="151" rx="10" fill="#F0F6FF" />
      <Path d="M114 93h117m-117 51h117m-78-95v151m42-151v151" stroke="#D8E6FA" strokeWidth="2" />
      <Path d="M117 169c25-25 34-7 52-34s28-17 56-55" fill="none" stroke="#0057FF" strokeWidth="6" strokeLinecap="round" />
      <Circle cx="169" cy="135" r="7" fill="#FFFFFF" stroke="#0057FF" strokeWidth="4" />
      <Path d="M204 75c0-12 16-28 16-28s16 16 16 28a16 16 0 1 1-32 0Z" fill="#FFC107" />
      <Circle cx="220" cy="74" r="5" fill="#FFFFFF" />
      <MovingCar animatedProps={carProps}>
        <Circle cx="145" cy="175" r="19" fill="#FFFFFF" stroke="#D7E8FF" strokeWidth="2" />
        <Path d="M130 174H160L163 182H127Z" fill="#0057FF" />
        <Path d="M137 167H152L158 174H132Z" fill="#9DCAFF" stroke="#0057FF" strokeWidth="2" />
        <Circle cx="136" cy="182" r="3.5" fill="#0B1F3A" />
        <Circle cx="155" cy="182" r="3.5" fill="#0B1F3A" />
      </MovingCar>

      <Rect x="117" y="205" width="112" height="33" rx="9" fill="#FFFFFF" stroke="#DCE8F9" strokeWidth="1.5" />
      <Circle cx="131" cy="221" r="10" fill="#FFE3C5" />
      <Circle cx="131" cy="218" r="4" fill="#B9734F" />
      <Path d="M124 229c1-6 13-6 14 0" fill="#0057FF" />
      <Text x="146" y="219" fill="#0B1F3A" fontSize="9.5" fontWeight="700">On the way</Text>
      <Text x="146" y="231" fill="#52627A" fontSize="9">5 min away</Text>

      <Path d="M273 104c0-23 29-51 29-51s29 28 29 51a29 29 0 1 1-58 0Z" fill="#0057FF" />
      <Circle cx="302" cy="99" r="19" fill="#FFFFFF" />
      <Path d="M287 104h30l5 7h-40Z" fill="#0057FF" />
      <Path d="M293 98h18l6 6h-30Z" fill="#BBD5FA" />
      <Circle cx="293" cy="112" r="3.5" fill="#203859" />
      <Circle cx="315" cy="112" r="3.5" fill="#203859" />
      <G>
        <Circle cx="82" cy="103" r="19" fill="#E8F2FF" />
        <Path d="M69 106h27l5 6H64Z" fill="#0057FF" />
        <Path d="M75 100h15l6 6H70Z" fill="#FFFFFF" />
        <Circle cx="74" cy="113" r="3.5" fill="#203859" />
        <Circle cx="94" cy="113" r="3.5" fill="#203859" />
      </G>
    </Svg>
  );
}
