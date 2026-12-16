import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { SideProfileCarSvg } from '..';
import { useTheme } from '../../hooks/useTheme';
import { useReducedEffects } from '../glass/GlassBackground';
import { Icon, IconName } from '../Icon';
import { PulseRing } from '../ScreenMotion';

export type IntroKind = 'taxi' | 'driver' | 'safety';

const GOLD = '#F8B400';
const GOLD_DEEP = '#E09A00';
const NAVY = '#16355F';
const BLUE = '#1F6FEB';
const GREEN = '#12B76A';
const RED = '#E5484D';
const DASH_W = 36;

type Grad = [string, string];

/* ---------- motion hooks ---------- */

/** 0 -> 1 -> 0 forever, eased. For bobbing and breathing. */
function useBob(duration: number, reduced: boolean, delay = 0) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, easing: ease, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: ease, useNativeDriver: true }),
      ]),
    );
    const anim = delay > 0 ? Animated.sequence([Animated.delay(delay), loop]) : loop;
    anim.start();
    return () => anim.stop();
  }, [v, duration, delay, reduced]);
  return v;
}

/** 0 -> 1 on repeat, linear. For drifting, spinning and rising. */
function useDrift(duration: number, reduced: boolean, delay = 0) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }),
    );
    const anim = delay > 0 ? Animated.sequence([Animated.delay(delay), loop]) : loop;
    anim.start();
    return () => anim.stop();
  }, [v, duration, delay, reduced]);
  return v;
}

/* ---------- soft background pieces ---------- */

function Cloud({
  top,
  size,
  sceneW,
  duration,
  startAt,
  reduced,
}: {
  top: number;
  size: number;
  sceneW: number;
  duration: number;
  startAt: number;
  reduced: boolean;
}) {
  const x = useDrift(duration, reduced);
  const travel = sceneW + size;
  const puff = 'rgba(255,255,255,0.88)';
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top,
        left: -size,
        width: size,
        height: size * 0.5,
        opacity: reduced
          ? 0.9
          : x.interpolate({ inputRange: [0, 0.12, 0.88, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          {
            translateX: reduced
              ? startAt * travel
              : x.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }),
          },
        ],
      }}
    >
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          width: size,
          height: size * 0.28,
          borderRadius: size,
          backgroundColor: puff,
          shadowColor: NAVY,
          shadowOpacity: 0.12,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 4 },
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.18,
          bottom: size * 0.12,
          width: size * 0.38,
          height: size * 0.38,
          borderRadius: size,
          backgroundColor: puff,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.42,
          bottom: size * 0.12,
          width: size * 0.3,
          height: size * 0.3,
          borderRadius: size,
          backgroundColor: puff,
        }}
      />
    </Animated.View>
  );
}

/** Glossy ball sun with a halo. */
function Sun({ left, top, size, reduced }: { left: number; top: number; size: number; reduced: boolean }) {
  const breathe = useBob(1800, reduced);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width: size,
        height: size,
        transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }],
      }}
    >
      <PulseRing size={size} color="#FFD25A" />
      <LinearGradient
        colors={['#FFF1A8', '#FFC93C', '#F2A100']}
        start={{ x: 0.25, y: 0.1 }}
        end={{ x: 0.85, y: 1 }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          shadowColor: GOLD,
          shadowOpacity: 0.7,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 0 },
        }}
      />
    </Animated.View>
  );
}

/** Soft ellipse that makes an object look like it sits on the ground. */
function GroundShadow({ width, opacity = 0.28 }: { width: number; opacity?: number }) {
  return (
    <View
      pointerEvents="none"
      style={{
        width,
        height: width * 0.16,
        borderRadius: width,
        backgroundColor: `rgba(10,25,60,${opacity})`,
      }}
    />
  );
}

/* ---------- vehicles (plain shapes, shaded to look rounded) ---------- */

function Wheel({ size, reduced }: { size: number; reduced: boolean }) {
  const spin = useDrift(520, reduced);
  const rim = size * 0.58;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#161C2B',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.35,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 3 },
        elevation: 3,
      }}
    >
      <LinearGradient
        colors={['#F4F8FF', '#9FB0C8']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{ width: rim, height: rim, borderRadius: rim / 2, alignItems: 'center', justifyContent: 'center' }}
      >
        <Animated.View style={{ width: rim, height: rim, alignItems: 'center', justifyContent: 'center', transform: [{ rotate }] }}>
          <View style={{ position: 'absolute', width: rim * 0.9, height: 2, backgroundColor: '#6D7C95' }} />
          <View style={{ position: 'absolute', width: 2, height: rim * 0.9, backgroundColor: '#6D7C95' }} />
        </Animated.View>
        <View style={{ position: 'absolute', width: rim * 0.3, height: rim * 0.3, borderRadius: rim, backgroundColor: '#4B5870' }} />
      </LinearGradient>
    </View>
  );
}

function Shaded({
  colors,
  style,
}: {
  colors: Grad;
  style: React.ComponentProps<typeof View>['style'];
}) {
  return (
    <LinearGradient colors={colors} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={style} />
  );
}

/** Side-on motorbike with rider, facing right. 112 x 80. */
function Bike({ reduced }: { reduced: boolean }) {
  return (
    <View style={{ width: 112, height: 80 }}>
      <View style={{ position: 'absolute', left: 2, bottom: 0 }}>
        <Wheel size={32} reduced={reduced} />
      </View>
      <View style={{ position: 'absolute', left: 76, bottom: 0 }}>
        <Wheel size={32} reduced={reduced} />
      </View>
      <Shaded colors={['#FF7A7F', '#C62F3A']} style={{ position: 'absolute', left: 26, bottom: 14, width: 56, height: 22, borderRadius: 9 }} />
      <Shaded colors={['#FF9A9E', '#D8404B']} style={{ position: 'absolute', left: 46, bottom: 30, width: 28, height: 16, borderRadius: 8 }} />
      <View style={{ position: 'absolute', left: 22, bottom: 32, width: 30, height: 8, borderRadius: 4, backgroundColor: '#1E2638' }} />
      <View style={{ position: 'absolute', left: 88, bottom: 14, width: 5, height: 38, borderRadius: 3, backgroundColor: '#8D9BB5', transform: [{ rotate: '-18deg' }] }} />
      <View style={{ position: 'absolute', left: 76, bottom: 50, width: 18, height: 5, borderRadius: 3, backgroundColor: '#1E2638' }} />
      <View style={{ position: 'absolute', left: 94, bottom: 36, width: 9, height: 9, borderRadius: 5, backgroundColor: '#FFF2A8', shadowColor: GOLD, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } }} />
      <Shaded colors={['#3D6BC9', NAVY]} style={{ position: 'absolute', left: 36, bottom: 38, width: 18, height: 28, borderRadius: 9, transform: [{ rotate: '14deg' }] }} />
      <View style={{ position: 'absolute', left: 50, bottom: 52, width: 32, height: 6, borderRadius: 3, backgroundColor: '#2B4E8F', transform: [{ rotate: '-8deg' }] }} />
      <Shaded colors={['#FFD25A', GOLD_DEEP]} style={{ position: 'absolute', left: 44, bottom: 62, width: 17, height: 17, borderRadius: 9 }} />
    </View>
  );
}

/** Side-on auto-rickshaw, facing right. 122 x 82. */
function Auto({ reduced }: { reduced: boolean }) {
  return (
    <View style={{ width: 122, height: 82 }}>
      <View style={{ position: 'absolute', left: 12, bottom: 0 }}>
        <Wheel size={28} reduced={reduced} />
      </View>
      <View style={{ position: 'absolute', left: 90, bottom: 0 }}>
        <Wheel size={26} reduced={reduced} />
      </View>
      <Shaded colors={['#FFE27A', '#F0A800']} style={{ position: 'absolute', left: 2, bottom: 12, width: 112, height: 26, borderRadius: 11 }} />
      <Shaded
        colors={['#37C985', '#0D7A46']}
        style={{
          position: 'absolute',
          left: 6,
          bottom: 34,
          width: 84,
          height: 36,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 10,
          borderBottomLeftRadius: 4,
          borderBottomRightRadius: 4,
        }}
      />
      <View style={{ position: 'absolute', left: 18, bottom: 40, width: 52, height: 18, borderRadius: 7, backgroundColor: 'rgba(14,40,70,0.55)' }} />
      <View style={{ position: 'absolute', left: 26, bottom: 46, width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFD2A6' }} />
      <View style={{ position: 'absolute', left: 48, bottom: 46, width: 12, height: 12, borderRadius: 6, backgroundColor: '#F2B98B' }} />
      <View
        style={{
          position: 'absolute',
          left: 84,
          bottom: 30,
          width: 26,
          height: 30,
          borderTopRightRadius: 16,
          borderTopLeftRadius: 4,
          backgroundColor: 'rgba(235,248,255,0.8)',
          transform: [{ rotate: '8deg' }],
        }}
      />
      <View style={{ position: 'absolute', left: 108, bottom: 22, width: 9, height: 9, borderRadius: 5, backgroundColor: '#FFF2A8', shadowColor: GOLD, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } }} />
    </View>
  );
}

function Car() {
  return (
    <View style={{ width: 128, height: 52 }}>
      <SideProfileCarSvg width={128} height={52} />
    </View>
  );
}

/** Drops a vehicle in from the left, then idles with a tiny bounce and a ground shadow. */
function RoadUser({
  children,
  width,
  left,
  bottom,
  scale,
  delay,
  sceneW,
  reduced,
}: {
  children: React.ReactNode;
  width: number;
  left: number;
  bottom: number;
  scale: number;
  delay: number;
  sceneW: number;
  reduced: boolean;
}) {
  const [enter] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const bob = useBob(260, reduced, delay);

  useEffect(() => {
    if (reduced) return;
    const anim = Animated.spring(enter, {
      toValue: 1,
      delay,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [enter, delay, reduced]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        bottom,
        alignItems: 'center',
        transform: [
          { translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [-sceneW, 0] }) },
          { scale },
        ],
      }}
    >
      <Animated.View
        style={{ transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] }) }] }}
      >
        {children}
      </Animated.View>
      <View style={{ marginTop: -5 }}>
        <GroundShadow width={width * 0.92} />
      </View>
    </Animated.View>
  );
}

function RupeeCoin({ left, delay, reduced }: { left: number; delay: number; reduced: boolean }) {
  const t = useDrift(2600, reduced, delay);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        bottom: 0,
        opacity: reduced
          ? 0.95
          : t.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateY: reduced ? -34 : t.interpolate({ inputRange: [0, 1], outputRange: [0, -92] }) },
          { scale: reduced ? 1 : t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.5, 1, 1] }) },
        ],
      }}
    >
      <Shaded
        colors={['#FFE27A', GOLD_DEEP]}
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          borderWidth: 2,
          borderColor: '#FFF0B3',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: GOLD,
          shadowOpacity: 0.6,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        }}
      />
      <Text style={styles.rupee}>₹</Text>
    </Animated.View>
  );
}

/** Glossy tile with a lighter top and a darker lip so it reads as a raised object. */
function FloatBadge({
  icon,
  color,
  left,
  top,
  delay,
  size = 50,
  tilt = 0,
  reduced,
}: {
  icon: IconName;
  color: string;
  left: number;
  top: number;
  delay: number;
  size?: number;
  tilt?: number;
  reduced: boolean;
}) {
  const bob = useBob(1300, reduced, delay);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width: size,
        height: size + 5,
        transform: [
          { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
          { rotate: `${tilt}deg` },
        ],
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: 5,
          width: size,
          height: size,
          borderRadius: size * 0.34,
          backgroundColor: 'rgba(22,53,95,0.28)',
          shadowColor: NAVY,
          shadowOpacity: 0.3,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 8 },
        }}
      />
      <LinearGradient
        colors={['#FFFFFF', '#DCE8FA']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.34,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={size * 0.5} color={color} strokeWidth={2.2} />
      </LinearGradient>
    </Animated.View>
  );
}

/* ---------- scenes ---------- */

function TaxiScene({ sceneW, height, reduced }: { sceneW: number; height: number; reduced: boolean }) {
  const laneX = useDrift(520, reduced);
  const roadW = sceneW * 0.94;
  const roadH = 124;
  return (
    <>
      <Sun left={sceneW - 76} top={10} size={44} reduced={reduced} />
      <Cloud top={14} size={78} sceneW={sceneW} duration={22000} startAt={0.15} reduced={reduced} />
      <Cloud top={52} size={52} sceneW={sceneW} duration={17000} startAt={0.6} reduced={reduced} />

      {/* Road plane, tilted back so the lanes recede. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (sceneW - roadW) / 2,
          bottom: 4,
          width: roadW,
          height: roadH,
          borderRadius: 22,
          overflow: 'hidden',
          backgroundColor: '#34435F',
          transform: [{ perspective: 620 }, { rotateX: '64deg' }],
          shadowColor: '#000',
          shadowOpacity: 0.3,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 10 },
        }}
      >
        <View style={styles.roadEdgeTop} />
        <View style={styles.roadEdgeBottom} />
        {[0.34, 0.66].map((p) => (
          <View key={p} style={{ position: 'absolute', top: roadH * p - 3, left: 0, right: 0, height: 6, overflow: 'hidden' }}>
            <Animated.View
              style={{
                flexDirection: 'row',
                width: DASH_W * 18,
                transform: [{ translateX: laneX.interpolate({ inputRange: [0, 1], outputRange: [0, -DASH_W] }) }],
              }}
            >
              {Array.from({ length: 18 }, (_, i) => (
                <View
                  key={i}
                  style={{ width: 22, height: 6, marginRight: DASH_W - 22, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.85)' }}
                />
              ))}
            </Animated.View>
          </View>
        ))}
      </View>

      <RoadUser width={112} left={sceneW * 0.04} bottom={roadH * 0.42} scale={0.82} delay={350} sceneW={sceneW} reduced={reduced}>
        <Bike reduced={reduced} />
      </RoadUser>
      <RoadUser width={122} left={sceneW * 0.56} bottom={roadH * 0.4} scale={0.86} delay={200} sceneW={sceneW} reduced={reduced}>
        <Auto reduced={reduced} />
      </RoadUser>
      <RoadUser width={128} left={sceneW * 0.27} bottom={10} scale={1.02} delay={0} sceneW={sceneW} reduced={reduced}>
        <Car />
      </RoadUser>

      <View pointerEvents="none" style={{ position: 'absolute', left: sceneW * 0.27 + 20, bottom: 64, width: 90, height: height * 0.5 }}>
        <RupeeCoin left={4} delay={0} reduced={reduced} />
        <RupeeCoin left={34} delay={850} reduced={reduced} />
        <RupeeCoin left={62} delay={1700} reduced={reduced} />
      </View>
    </>
  );
}

function WheelRing({ size, color, thick }: { size: number; color: string; thick: number }) {
  return (
    <View
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: thick,
        borderColor: color,
      }}
    />
  );
}

function DriverScene({ sceneW, height, reduced }: { sceneW: number; height: number; reduced: boolean }) {
  const turn = useBob(1700, reduced);
  const cx = sceneW / 2;
  const wheel = Math.min(132, height * 0.56);
  const cy = height * 0.46;
  const rot = turn.interpolate({ inputRange: [0, 1], outputRange: ['-24deg', '24deg'] });
  const thick = wheel * 0.12;

  const face = (tone: 'front' | 'back') => {
    const main = tone === 'front' ? NAVY : '#0B1C36';
    return (
      <Animated.View
        style={{
          width: wheel,
          height: wheel,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ rotate: rot }],
        }}
      >
        <WheelRing size={wheel} color={main} thick={thick} />
        {tone === 'front' ? <WheelRing size={wheel - thick} color="rgba(120,160,230,0.55)" thick={2} /> : null}
        <View style={{ position: 'absolute', width: wheel - thick, height: wheel * 0.1, backgroundColor: main, borderRadius: 4 }} />
        <View style={{ position: 'absolute', top: wheel / 2, width: wheel * 0.1, height: wheel * 0.4, backgroundColor: main, borderRadius: 4 }} />
        <LinearGradient
          colors={tone === 'front' ? ['#FFE27A', GOLD_DEEP] : ['#9C6B00', '#7A5200']}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={{ width: wheel * 0.32, height: wheel * 0.32, borderRadius: wheel * 0.16, borderWidth: 3, borderColor: main }}
        />
      </Animated.View>
    );
  };

  return (
    <>
      <Sun left={18} top={12} size={34} reduced={reduced} />
      <Cloud top={20} size={70} sceneW={sceneW} duration={24000} startAt={0.5} reduced={reduced} />
      <Cloud top={height - 66} size={54} sceneW={sceneW} duration={19000} startAt={0.1} reduced={reduced} />

      <View pointerEvents="none" style={{ position: 'absolute', left: cx - wheel * 0.8, top: cy - wheel * 0.8, width: wheel * 1.6, height: wheel * 1.6 }}>
        <PulseRing size={wheel * 1.6} color="#FFFFFF" />
        <View style={{ width: wheel * 1.6, height: wheel * 1.6, borderRadius: wheel, backgroundColor: 'rgba(255,255,255,0.28)' }} />
      </View>

      <View style={{ position: 'absolute', left: cx - wheel * 0.5, top: cy + wheel * 0.58 }} pointerEvents="none">
        <GroundShadow width={wheel} opacity={0.3} />
      </View>

      <View pointerEvents="none" style={{ position: 'absolute', left: cx - wheel / 2, top: cy - wheel / 2, width: wheel, height: wheel }}>
        <View style={{ position: 'absolute', transform: [{ translateY: 9 }, { perspective: 700 }, { rotateX: '38deg' }] }}>
          {face('back')}
        </View>
        <View style={{ position: 'absolute', transform: [{ perspective: 700 }, { rotateX: '38deg' }] }}>
          {face('front')}
        </View>
      </View>

      <FloatBadge icon="Clock" color={BLUE} left={cx - wheel * 0.5 - 92} top={cy - wheel * 0.7} delay={0} tilt={-8} reduced={reduced} />
      <FloatBadge icon="Coins" color={GOLD_DEEP} left={cx + wheel * 0.5 + 38} top={cy - wheel * 0.8} delay={300} tilt={7} reduced={reduced} />
      <FloatBadge icon="ShieldCheck" color={GREEN} left={cx + wheel * 0.5 + 24} top={cy + wheel * 0.25} delay={600} tilt={-5} size={44} reduced={reduced} />
    </>
  );
}

function ChaseDot({ index, reduced }: { index: number; reduced: boolean }) {
  const v = useBob(500, reduced, index * 140);
  return (
    <Animated.View
      style={{
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: '#FFFFFF',
        shadowColor: NAVY,
        shadowOpacity: 0.3,
        shadowRadius: 3,
        shadowOffset: { width: 0, height: 2 },
        opacity: reduced ? 0.85 : v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
        transform: [{ scale: reduced ? 1 : v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.25] }) }],
      }}
    />
  );
}

function SafetyScene({ sceneW, height, reduced }: { sceneW: number; height: number; reduced: boolean }) {
  const sway = useBob(1900, reduced);
  const breathe = useBob(1400, reduced);
  const cx = sceneW / 2;
  const w = Math.min(96, height * 0.38);
  const h = w * 1.12;
  const top = height * 0.12;
  const rotateY = sway.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '16deg'] });

  const shieldShape = {
    width: w,
    height: h,
    borderTopLeftRadius: w * 0.22,
    borderTopRightRadius: w * 0.22,
    borderBottomLeftRadius: w * 0.5,
    borderBottomRightRadius: w * 0.5,
  };

  return (
    <>
      <Cloud top={10} size={64} sceneW={sceneW} duration={26000} startAt={0.7} reduced={reduced} />
      <Cloud top={height * 0.55} size={46} sceneW={sceneW} duration={20000} startAt={0.3} reduced={reduced} />

      {/* Ground ring under the shield */}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: cx - w * 0.9, top: top + h + 6, width: w * 1.8, height: w * 1.8, transform: [{ scaleY: 0.22 }] }}
      >
        <PulseRing size={w * 1.8} color="#FFFFFF" />
        <View style={{ width: w * 1.8, height: w * 1.8, borderRadius: w, backgroundColor: 'rgba(10,25,60,0.22)' }} />
      </View>

      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: cx - w / 2,
          top,
          width: w,
          height: h + 8,
          transform: [
            { perspective: 650 },
            { rotateY },
            { scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) },
          ],
        }}
      >
        {[8, 6, 4, 2].map((dy) => (
          <View key={dy} style={[shieldShape, { position: 'absolute', top: dy, backgroundColor: '#0B7A4A' }]} />
        ))}
        <LinearGradient
          colors={['#5BE3A4', GREEN, '#0E9458']}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={[
            shieldShape,
            {
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: GREEN,
              shadowOpacity: 0.45,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
            },
          ]}
        >
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: h * 0.4,
              borderTopLeftRadius: w * 0.22,
              borderTopRightRadius: w * 0.22,
              backgroundColor: 'rgba(255,255,255,0.22)',
            }}
          />
          <Icon name="ShieldCheck" size={w * 0.5} color="#FFFFFF" strokeWidth={2.2} />
        </LinearGradient>
      </Animated.View>

      <FloatBadge icon="KeyRound" color={BLUE} left={cx - w / 2 - 78} top={top + 4} delay={0} size={46} tilt={-8} reduced={reduced} />
      <FloatBadge icon="ShieldAlert" color={RED} left={cx + w / 2 + 32} top={top + 14} delay={400} size={46} tilt={8} reduced={reduced} />

      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 26, right: 26, bottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: GREEN, borderWidth: 3, borderColor: '#FFFFFF', shadowColor: NAVY, shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 3 } }} />
        {Array.from({ length: 8 }, (_, i) => (
          <ChaseDot key={i} index={i} reduced={reduced} />
        ))}
        <Icon name="MapPin" size={30} color={GOLD} strokeWidth={2.4} />
      </View>
    </>
  );
}

/**
 * Animated illustration for one intro slide. It has no box of its own, only soft light blobs, so it
 * sits on the screen background instead of looking pasted on.
 */
export function IntroScene({ kind, height }: { kind: IntroKind; height: number }) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const reduced = useReducedEffects();
  const sceneW = Math.min(420, width - 32);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.scene, { width: sceneW, height }]}
    >
      <View pointerEvents="none" style={[styles.blob, { backgroundColor: colors.primary, opacity: 0.14, width: sceneW * 0.8, height: sceneW * 0.8, left: -sceneW * 0.2, top: -sceneW * 0.25 }]} />
      <View pointerEvents="none" style={[styles.blob, { backgroundColor: '#FFFFFF', opacity: 0.3, width: sceneW * 0.7, height: sceneW * 0.7, right: -sceneW * 0.2, bottom: -sceneW * 0.3 }]} />
      {kind === 'taxi' ? <TaxiScene sceneW={sceneW} height={height} reduced={reduced} /> : null}
      {kind === 'driver' ? <DriverScene sceneW={sceneW} height={height} reduced={reduced} /> : null}
      {kind === 'safety' ? <SafetyScene sceneW={sceneW} height={height} reduced={reduced} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { alignSelf: 'center', overflow: 'hidden', borderRadius: 32 },
  blob: { position: 'absolute', borderRadius: 999 },
  roadEdgeTop: { position: 'absolute', top: 6, left: 0, right: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.7)' },
  roadEdgeBottom: { position: 'absolute', bottom: 6, left: 0, right: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.7)' },
  rupee: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 3,
    textAlign: 'center',
    color: NAVY,
    fontSize: 15,
    fontWeight: '800',
  },
});