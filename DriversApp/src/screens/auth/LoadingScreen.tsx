import { useUiText } from '../../i18n/useUiText';
import { LinearGradient } from 'expo-linear-gradient';
import { CarFront } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useReducedEffects } from '../../components/glass/GlassBackground';
import { useTheme } from '../../hooks/useTheme';

const SOFT_WHITE = '#F1F7FC';

// Uses system fonts so the first frame can render while brand fonts load.
// The background matches the animated splash, so the two screens feel like one.
export function LoadingScreen() {
  const ui = useUiText();
  const { colors } = useTheme();
  const reduced = useReducedEffects();
  const [enter] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;
    const intro = Animated.timing(enter, {
      toValue: 1,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    intro.start();
    loop.start();
    return () => {
      intro.stop();
      loop.stop();
    };
  }, [enter, pulse, reduced]);

  return (
    <LinearGradient
      colors={[colors.inkStart, colors.inkMid, colors.inkEnd]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={styles.screen}
    >
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.content}>
        <Animated.View
          style={[
            styles.brand,
            {
              opacity: enter,
              transform: [
                { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
              ],
            },
          ]}
          accessible
          accessibilityLabel={ui("YellaRide Driver")}
        >
          <View style={styles.logoWrap}>
            {reduced ? null : (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.pulseRing,
                  {
                    borderColor: colors.goldOnInk,
                    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
                    transform: [
                      { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) },
                    ],
                  },
                ]}
              />
            )}
            <View style={[styles.logoRing, { borderColor: 'rgba(241,247,252,0.28)' }]}>
              <View style={[styles.logo, { backgroundColor: colors.primary }]}>
                <CarFront size={54} color={SOFT_WHITE} strokeWidth={1.8} />
              </View>
            </View>
          </View>
          <Text adjustsFontSizeToFit numberOfLines={1} style={styles.name}>
            Yella<Text style={{ color: colors.goldOnInk }}>Ride</Text>
          </Text>
          <Text style={styles.subtitle}>{ui("DRIVER")}</Text>
        </Animated.View>
        <View
          style={styles.loading}
          accessibilityRole="progressbar"
          accessibilityLabel={ui("Loading YellaRide")}
        >
          <ActivityIndicator size="small" color={colors.goldOnInk} />
          <Text style={styles.loadingText}>{ui("Loading YellaRide…")}</Text>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  brand: { width: '100%', alignItems: 'center' },
  logoWrap: {
    width: 136,
    height: 136,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  pulseRing: {
    position: 'absolute',
    width: 136,
    height: 136,
    borderRadius: 40,
    borderWidth: 2,
  },
  logoRing: {
    width: 136,
    height: 136,
    borderRadius: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 108,
    height: 108,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: SOFT_WHITE, fontSize: 46, fontWeight: '600', letterSpacing: -1.2 },
  subtitle: {
    color: 'rgba(241,247,252,0.7)',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 3,
    marginTop: 10,
  },
  loading: { alignItems: 'center', gap: 12, marginTop: 64 },
  loadingText: { color: 'rgba(241,247,252,0.85)', fontSize: 14, letterSpacing: 0.3 },
});
