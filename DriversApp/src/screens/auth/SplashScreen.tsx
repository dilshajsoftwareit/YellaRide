import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SideProfileCarSvg } from '../../components';
import { DriverWordmark } from '../../components/DriverWordmark';
import { useReducedEffects } from '../../components/glass/GlassBackground';
import { PulseRing } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';

interface Block {
  w: number;
  h: number;
}

const GAP = 6;
const ROAD_H = 36;
const DASH_W = 36;
const DASH_COUNT = 16;

const FAR_BLOCKS: Block[] = [
  { w: 34, h: 52 },
  { w: 26, h: 78 },
  { w: 40, h: 44 },
  { w: 30, h: 66 },
  { w: 36, h: 90 },
  { w: 28, h: 56 },
  { w: 42, h: 48 },
  { w: 32, h: 72 },
];

const NEAR_BLOCKS: Block[] = [
  { w: 46, h: 70 },
  { w: 34, h: 104 },
  { w: 52, h: 58 },
  { w: 38, h: 88 },
  { w: 44, h: 120 },
  { w: 36, h: 64 },
  { w: 50, h: 96 },
];

const STARS = [
  { left: '8%', top: 14, delay: 0 },
  { left: '24%', top: 34, delay: 500 },
  { left: '41%', top: 12, delay: 1100 },
  { left: '58%', top: 40, delay: 300 },
  { left: '70%', top: 16, delay: 800 },
  { left: '15%', top: 58, delay: 1400 },
] as const;

function patternWidth(blocks: Block[]) {
  return blocks.reduce((sum, b) => sum + b.w + GAP, 0);
}

/** A row of buildings that scrolls left forever. Two copies make the loop seamless. */
function Skyline({
  blocks,
  color,
  windowColor,
  duration,
  reduced,
  litEvery,
}: {
  blocks: Block[];
  color: string;
  windowColor: string;
  duration: number;
  reduced: boolean;
  litEvery: number;
}) {
  const [x] = useState(() => new Animated.Value(0));
  const width = patternWidth(blocks);

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(x, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [x, duration, reduced]);

  const copies = [0, 1];

  return (
    <View pointerEvents="none" style={[styles.skylineClip, { bottom: ROAD_H - 2 }]}>
      <Animated.View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          width: width * 2,
          transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, -width] }) }],
        }}
      >
        {copies.map((copy) => (
          <View key={copy} style={{ flexDirection: 'row', alignItems: 'flex-end', width }}>
            {blocks.map((b, bi) => {
              const cols = Math.max(1, Math.floor((b.w - 8) / 9));
              const rows = Math.min(6, Math.max(1, Math.floor((b.h - 12) / 14)));
              const cells = Array.from({ length: cols * rows }, (_, i) => i);
              return (
                <View
                  key={bi}
                  style={{
                    width: b.w,
                    height: b.h,
                    marginRight: GAP,
                    backgroundColor: color,
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4,
                    padding: 5,
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 5,
                    alignContent: 'flex-start',
                  }}
                >
                  {cells.map((i) => (
                    <View
                      key={i}
                      style={{
                        width: 4,
                        height: 5,
                        borderRadius: 1,
                        backgroundColor: windowColor,
                        opacity: (i * 7 + b.w + bi) % litEvery === 0 ? 0.9 : 0.12,
                      }}
                    />
                  ))}
                </View>
              );
            })}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

function Star({ left, top, delay, reduced }: { left: string; top: number; delay: number; reduced: boolean }) {
  const [v] = useState(() => new Animated.Value(reduced ? 0.7 : 0));

  useEffect(() => {
    if (reduced) return;
    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 900, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.15, duration: 900, useNativeDriver: true }),
        ]),
      ),
    ]);
    anim.start();
    return () => anim.stop();
  }, [v, delay, reduced]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: left as `${number}%`,
        top,
        width: 3,
        height: 3,
        borderRadius: 2,
        backgroundColor: '#FFFFFF',
        opacity: v,
      }}
    />
  );
}

/** Dashed lane markings that stream past the car. */
function LaneMarks({ reduced }: { reduced: boolean }) {
  const [x] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(x, { toValue: 1, duration: 520, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [x, reduced]);

  return (
    <View pointerEvents="none" style={styles.laneClip}>
      <Animated.View
        style={{
          flexDirection: 'row',
          width: DASH_W * DASH_COUNT,
          transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, -DASH_W] }) }],
        }}
      >
        {Array.from({ length: DASH_COUNT }, (_, i) => (
          <View key={i} style={styles.dash} />
        ))}
      </Animated.View>
    </View>
  );
}

/** Map pin that drops onto the road with a bounce, with a pulsing ground ring. */
function DestinationPin({ color, reduced }: { color: string; reduced: boolean }) {
  const [drop] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) return;
    const anim = Animated.spring(drop, {
      toValue: 1,
      delay: 900,
      friction: 4,
      tension: 80,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [drop, reduced]);

  return (
    <View pointerEvents="none" style={styles.pinWrap}>
      <View style={styles.pinGround}>
        <PulseRing size={30} color={color} />
      </View>
      <Animated.View
        style={{
          alignItems: 'center',
          opacity: drop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
          transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-70, 0] }) }],
        }}
      >
        <View style={[styles.pinHead, { backgroundColor: color }]}>
          <View style={styles.pinDot} />
        </View>
      </Animated.View>
    </View>
  );
}

export function SplashScreen() {
  const { colors } = useTheme();
  const { height, width } = useWindowDimensions();
  const reduced = useReducedEffects();
  const [enter] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [carIn] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [bob] = useState(() => new Animated.Value(0));
  const [sweep] = useState(() => new Animated.Value(0));
  const [sun] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) return;
    const intro = Animated.parallel([
      Animated.timing(enter, {
        toValue: 1,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(sun, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(carIn, {
        toValue: 1,
        duration: 1100,
        delay: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    intro.start();
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 240, useNativeDriver: true }),
      ]),
    );
    bobLoop.start();
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1300,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      intro.stop();
      bobLoop.stop();
      loop.stop();
    };
  }, [enter, sun, carIn, bob, sweep, reduced]);

  const sceneHeight = Math.min(260, Math.max(200, height * 0.3));

  return (
    <LinearGradient
      colors={[colors.inkStart, colors.inkMid, colors.inkEnd]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={styles.screen}
    >
      <SafeAreaView style={styles.content}>
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: enter,
            transform: [
              { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
            ],
          }}
        >
          <DriverWordmark onDark />
        </Animated.View>

        <Animated.View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.scene,
            {
              height: sceneHeight,
              opacity: enter,
              transform: [
                { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
              ],
            },
          ]}
        >
          {STARS.map((s, i) => (
            <Star key={i} left={s.left} top={s.top} delay={s.delay} reduced={reduced} />
          ))}

          <Animated.View
            pointerEvents="none"
            style={[
              styles.moon,
              {
                opacity: sun,
                transform: [
                  { translateY: sun.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) },
                ],
              },
            ]}
          >
            <PulseRing size={36} color={colors.goldOnInk} />
            <View style={[styles.moonDisc, { backgroundColor: colors.goldOnInk }]} />
          </Animated.View>

          <Skyline
            blocks={FAR_BLOCKS}
            color="rgba(241,247,252,0.07)"
            windowColor={colors.goldOnInk}
            duration={26000}
            reduced={reduced}
            litEvery={9}
          />
          <Skyline
            blocks={NEAR_BLOCKS}
            color="rgba(241,247,252,0.13)"
            windowColor={colors.goldOnInk}
            duration={13000}
            reduced={reduced}
            litEvery={5}
          />

          <View style={styles.road}>
            <LaneMarks reduced={reduced} />
          </View>

          <DestinationPin color={colors.goldOnInk} reduced={reduced} />

          <View pointerEvents="none" style={styles.carLane}>
            <Animated.View
              style={{
                transform: [
                  {
                    translateX: carIn.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-width * 0.7, 0],
                    }),
                  },
                  {
                    translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] }),
                  },
                ],
              }}
            >
              <SideProfileCarSvg width={128} height={50} />
            </Animated.View>
          </View>
        </Animated.View>

        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Loading YellaRide"
          style={[styles.track, { backgroundColor: 'rgba(241,247,252,0.2)' }]}
        >
          <Animated.View
            style={{
              width: '40%',
              height: '100%',
              borderRadius: 3,
              backgroundColor: colors.goldOnInk,
              transform: [
                {
                  translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-60, 140] }),
                },
              ],
            }}
          />
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 36, padding: 20 },
  scene: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: 'rgba(241,247,252,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(241,247,252,0.12)',
  },
  skylineClip: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 130,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  moon: { position: 'absolute', top: 18, right: 22, width: 36, height: 36 },
  moonDisc: { width: 36, height: 36, borderRadius: 18, opacity: 0.95 },
  road: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: ROAD_H,
    backgroundColor: 'rgba(0,0,0,0.38)',
    justifyContent: 'center',
  },
  laneClip: { height: 3, overflow: 'hidden' },
  dash: {
    width: 20,
    height: 3,
    marginRight: DASH_W - 20,
    borderRadius: 2,
    backgroundColor: 'rgba(241,247,252,0.55)',
  },
  carLane: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 8,
    alignItems: 'center',
  },
  pinWrap: {
    position: 'absolute',
    right: 34,
    bottom: ROAD_H + 2,
    width: 30,
    alignItems: 'center',
  },
  pinGround: {
    position: 'absolute',
    bottom: -8,
    width: 30,
    height: 30,
    transform: [{ scaleY: 0.35 }],
  },
  pinHead: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderBottomLeftRadius: 0,
    transform: [{ rotate: '-45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  pinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#0B1F3A' },
  track: { width: 120, height: 5, borderRadius: 3, overflow: 'hidden' },
});