import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { LocalizedText as Text } from '../../i18n/Localized';

function Car({ x, y, angle, color }: { x: number; y: number; angle: number; color: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${angle})`}>
      <Rect x={-17} y={-8} width={35} height={20} rx={7} fill="#153659" opacity={0.18} />
      <Rect x={-17} y={-10} width={34} height={20} rx={7} fill={color} stroke="#fff" strokeWidth={2} />
      <Rect x={-11} y={-7} width={21} height={14} rx={4} fill="#163353" />
      <Rect x={-6} y={-7} width={11} height={14} rx={2} fill={color} />
      <Path d="M13 -5v2m0 6v2" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
    </G>
  );
}

function PickupMap() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 220">
      <Ellipse cx={160} cy={182} rx={129} ry={21} fill="#487ABD" opacity={0.09} />
      <Path d="M38 79L112 56 204 80 276 58 303 171 217 201 116 177 15 199Z" fill="#ABC7EE" />
      <Path d="M38 72L112 49 204 73 276 51 303 164 217 194 116 170 15 192Z" fill="#E2EEFF" stroke="#fff" strokeWidth={6} strokeLinejoin="round" />
      <Path d="M112 50L204 74 217 193 116 169Z" fill="#C6DDFB" />
      <Path d="M43 78L86 65 92 91 38 107ZM230 73L271 60 279 93 254 103ZM44 157L87 146 93 168 33 181Z" fill="#A0E4C6" />
      <Path d="M36 114L113 91 210 119 283 94M24 154L115 131 214 158 295 131M86 61L104 172M242 64L263 178M177 69L187 185" stroke="white" strokeWidth={8} fill="none" />
      <Path d="M210 75L221 193 243 184 232 68Z" fill="#94C7FF" opacity={0.7} />
      <Path d="M63 145L115 131 159 144 189 136 210 142 255 122" stroke="#135CFF" strokeDasharray="4 7" strokeWidth={4} strokeLinecap="round" fill="none" />
      <Car x={64} y={144} angle={-14} color="#1462F5" />
      <Car x={256} y={105} angle={76} color="#FFBE20" />
      <Car x={209} y={157} angle={15} color="#2577F9" />
      <Ellipse cx={160} cy={137} rx={16} ry={6} fill="#0057FF" opacity={0.3} />
    </Svg>
  );
}

function Phone() {
  return (
    <>
      <Svg width="100%" height="100%" viewBox="0 0 320 220">
        <Defs>
          <LinearGradient id="screen" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#94C4FF" /><Stop offset="1" stopColor="#F3F8FF" />
          </LinearGradient>
        </Defs>
        <Ellipse cx={160} cy={204} rx={94} ry={10} fill="#5484BD" opacity={0.12} />
        <Rect x={97} y={12} width={126} height={194} rx={24} fill="#15365E" />
        <Rect x={103} y={18} width={114} height={182} rx={19} fill="url(#screen)" />
        <Rect x={139} y={22} width={42} height={7} rx={4} fill="#15365E" />
        <Path d="M143 192h34" stroke="#15365E" strokeWidth={3} strokeLinecap="round" />
        <Path d="M65 50v18m-9-9h18M250 34v14m-7-7h14" stroke="#5097FF" strokeWidth={4} strokeLinecap="round" />
        <Circle cx={270} cy={73} r={4} fill="#FFBB11" />
        <Circle cx={50} cy={160} r={5} fill="#69B2FF" />
      </Svg>
      <View style={[styles.notice, { left: '8%', top: 100 }]}>
        <Ionicons name="time" color="#0057FF" size={18} />
        <Text style={styles.noticeText} maxFontSizeMultiplier={1.1}>Pickup in 5 min</Text>
      </View>
      <View style={[styles.notice, { right: '8%', top: 145 }]}>
        <Ionicons name="car" color="#048554" size={18} />
        <Text style={styles.noticeText} maxFontSizeMultiplier={1.1}>Driver has arrived</Text>
      </View>
    </>
  );
}

export default function PermissionArt({ location }: { location: boolean }) {
  const reduced = useReducedMotion();
  const phase = useSharedValue(0);
  useEffect(() => {
    if (!reduced) phase.set(withRepeat(withTiming(1, { duration: 2300, easing: Easing.linear }), -1));
    return () => cancelAnimation(phase);
  }, [phase, reduced]);
  const motion = useAnimatedStyle(() => {
    const t = phase.value;
    return location ? { transform: [{ translateY: -6 * Math.sin(Math.PI * t) }] }
      : { transform: [{ rotate: `${Math.sin(t * Math.PI * 8) * 9 * Math.max(0, 1 - t * 1.8)}deg` }] };
  });
  const pulse = useAnimatedStyle(() => ({
    opacity: 1 - phase.value, transform: [{ scale: 0.75 + 0.6 * phase.value }],
  }));
  return (
    <View style={styles.frame} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {location ? <PickupMap /> : <Phone />}
      {location && (
        <Animated.View style={[styles.rings, pulse]}>
          <Svg width={112} height={50}>
            <Ellipse fill="none" cx={56} cy={25} rx={52} ry={21} stroke="#458AFF" strokeWidth={2} opacity={0.5} />
            <Ellipse fill="none" cx={56} cy={25} rx={35} ry={14} stroke="#0057FF" strokeWidth={3} opacity={0.7} />
          </Svg>
        </Animated.View>
      )}
      <Animated.View style={[location ? styles.pin : styles.bell, motion]}>
        {location ? (
          <Svg width={96} height={120} viewBox="0 0 96 120">
            <Defs>
              <LinearGradient id="gold" x1="0%" y1="0%" x2="80%" y2="100%">
                <Stop offset="0" stopColor="#FFE064" /><Stop offset="1" stopColor="#FFAD00" />
              </LinearGradient>
            </Defs>
            <Path d="M48 117C39 106 5 73 5 47a43 43 0 1 1 86 0c0 26-34 59-43 70Z" fill="url(#gold)" stroke="#fff" strokeWidth={4} />
            <Circle cx={48} cy={47} r={17} fill="white" />
          </Svg>
        ) : (
          <Svg width={98} height={66} viewBox="0 0 98 66">
            <Path d="M18 15Q8 25 13 39M9 9Q-2 23 4 42M80 15Q90 25 85 39M89 9Q100 23 94 42" fill="none" stroke="#0057FF" strokeWidth={3} strokeLinecap="round" />
            <Circle cx={49} cy={55} r={9} fill="#EC8E00" />
            <Path d="M43 10a6 6 0 0 1 12 0Q71 14 71 34L77 47Q79 54 72 54H26Q19 54 21 47L27 34Q27 14 43 10Z" fill="#FFC421" stroke="#fff" strokeWidth={3} />
            <Path d="M36 30Q37 21 44 19" fill="none" stroke="#FFEE9F" strokeWidth={4} strokeLinecap="round" />
          </Svg>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', maxWidth: 320, height: 220, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  pin: { position: 'absolute', top: 18 },
  bell: { position: 'absolute', top: 32 },
  rings: { position: 'absolute', top: 112 },
  notice: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FFFFFF', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 14,
    boxShadow: '0px 4px 12px rgba(20,63,122,0.16)',
  },
  noticeText: { fontSize: 12, fontWeight: '700', color: '#102D51' },
});
