import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Motion, {
  cancelAnimation, Easing, interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

const scenes = {
  safe: require('../../../assets/intro/safe.webp'),
  fair: require('../../../assets/intro/fair.webp'),
  tracking: require('../../../assets/intro/tracking.webp'),
  language: require('../../../assets/intro/language.webp'),
};
const coin = require('../../../assets/intro/coin.webp');
const taxi = require('../../../assets/intro/taxi.webp');
export type SceneName = keyof typeof scenes;

type Layer = { progress: SharedValue<number>; unit: number };
type Props = {
  name: SceneName;
  width: number;
  height: number;
  active: boolean;
  motion: boolean;
  shift: Animated.AnimatedInterpolation<number>;
  sky: string;
};

// Locations are in the original 1122 x 1402 render, including the phone display.
const road = 'M370 1160 C490 1090 380 1055 577 980 S460 880 491 793 C510 745 584 760 620 728 Q645 710 680 700';
const Trace = Motion.createAnimatedComponent(Path);

function Tracking({ progress, unit }: Layer) {
  const trace = useAnimatedProps(() => ({ strokeDashoffset: 810 * (1 - progress.value) }));
  const drive = useAnimatedStyle(() => {
    const t = [0, 0.22, 0.42, 0.64, 0.84, 1];
    return { transform: [
      { translateX: unit * interpolate(progress.value, t, [370, 423, 451, 503, 574, 620]) },
      { translateY: unit * interpolate(progress.value, t, [1160, 1115, 1062, 1016, 981, 954]) },
      { rotate: interpolate(progress.value, t, [54, 27, 34, 58, 65, 36]) + 'deg' },
    ] };
  });
  return (
    <>
      <Svg width="100%" height="100%" viewBox="0 0 1122 1402">
        {[36, 22, 13].map((strokeWidth, i) => (
          <Trace key={i} d={road} fill="none" stroke={['#58E2FF', 'white', '#0057FF'][i]}
            opacity={i === 0 ? 0.55 : 1} strokeWidth={strokeWidth} strokeLinecap="round"
            strokeDasharray={[810, 810]} animatedProps={trace} />
        ))}
      </Svg>
      <Motion.Image source={taxi} fadeDuration={0} style={[{
        position: 'absolute', left: -58 * unit, top: -58 * unit, width: 116 * unit, height: 116 * unit,
      }, drive]} />
      <View style={[styles.eta, { padding: 23 * unit, borderRadius: 32 * unit }]}>
        <Text allowFontScaling={false} style={{ fontSize: 41 * unit, fontWeight: '800', color: '#0B1F3A' }}>5 min away</Text>
      </View>
    </>
  );
}

function Coin({ progress, unit, i }: Layer & { i: number }) {
  const drop = useAnimatedStyle(() => {
    const t = interpolate(progress.value, [i * 0.17, 0.62 + i * 0.17, 1], [0, 1, 1], 'clamp');
    return { opacity: Math.min(1, t * 4), transform: [
      { translateY: (t * t - 1) * 340 * unit },
      { rotate: (1 - t) * 95 + (i === 1 ? -15 : 16) + 'deg' },
    ] };
  });
  const size = [164, 119, 94][i] * unit;
  return <Motion.Image source={coin} fadeDuration={0} style={[{
    position: 'absolute', width: size, height: size,
    left: [515, 743, 65][i] * unit, top: [332, 450, 856][i] * unit,
  }, drop]} />;
}

function Bubble({ progress, unit, i }: Layer & { i: number }) {
  const pop = useAnimatedStyle(() => {
    const t = progress.value - i * 0.19;
    return { opacity: interpolate(t, [0, 0.18], [0, 1], 'clamp'),
      transform: [{ scale: interpolate(t, [0, 0.26, 0.4], [0.55, 1.06, 1], 'clamp') }] };
  });
  return (
    <Motion.View style={[styles.bubble, pop, {
      left: (i === 1 ? 676 : 643) * unit, top: (574 + i * 178) * unit,
      width: 299 * unit, height: 129 * unit, borderRadius: 52 * unit,
      borderBottomLeftRadius: i === 1 ? 52 * unit : 8 * unit,
      borderBottomRightRadius: i === 1 ? 8 * unit : 52 * unit,
      backgroundColor: ['#0057FF', '#FFE39A', '#FFE1EB'][i],
    }]}>
      <Text allowFontScaling={false} style={{ color: i ? '#0B1F3A' : '#FFFFFF', fontSize: 52 * unit, fontWeight: '700' }}>
        {['English', 'తెలుగు', 'हिन्दी'][i]}
      </Text>
    </Motion.View>
  );
}

export default function IntroScene({ name, width, height, active, motion, shift, sky }: Props) {
  const [loaded, setLoaded] = useState(false);
  const progress = useSharedValue(1);
  useEffect(() => {
    if (!motion || !loaded) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    if (active) progress.value = withTiming(1, { duration: 840, easing: Easing.linear });
    return () => cancelAnimation(progress);
  }, [active, loaded, motion, progress]);

  // Cover the frame and crop excess sky before the lower part of the photo.
  const unit = Math.max(width / 1122, height / 1402);
  const imageHeight = unit * 1402;
  const imageWidth = unit * 1122;
  const layer = { progress, unit };
  return (
    <View pointerEvents="none" style={{ height, overflow: 'hidden', backgroundColor: sky }}>
      <Animated.View style={{
        position: 'absolute', width: imageWidth, left: name === 'safe' ? Math.max(-width * 0.008, (width - imageWidth) / 2) : (width - imageWidth) / 2, height: imageHeight,
        bottom: 0,
        transform: [{ translateX: motion ? shift : 0 }],
      }}>
        <Motion.Image resizeMode="cover" source={scenes[name]} fadeDuration={0} onLoad={() => setLoaded(true)}
          style={{ width: imageWidth, height: imageHeight }} />

        {name === 'fair' && (
          <Animated.View style={[StyleSheet.absoluteFill, motion && { transform: [{ translateX: Animated.multiply(shift, -0.7) }] }]}>
            {[0, 1, 2].map(i => <Coin key={i} i={i} {...layer} />)}
          </Animated.View>
        )}
        {name === 'tracking' && <Tracking {...layer} />}
        {name === 'language' && (
          <>
            <Text allowFontScaling={false} style={[styles.help, { fontSize: 43 * unit }]}>YellaRide Help</Text>
            {[0, 1, 2].map(i => <Bubble key={i} i={i} {...layer} />)}
          </>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  eta: { position: 'absolute', left: '57%', top: '33%', backgroundColor: 'white', elevation: 5,
    shadowColor: '#0B1F3A', shadowOpacity: 0.22, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  help: { position: 'absolute', top: '33%', left: '55%', width: '34%', textAlign: 'center', fontWeight: '800', color: '#0B1F3A' },
  bubble: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
});
