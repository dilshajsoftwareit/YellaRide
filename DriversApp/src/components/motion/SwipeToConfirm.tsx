import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  AccessibilityActionEvent,
  GestureResponderHandlers,
  Animated,
  Easing,
  LayoutChangeEvent,
  PanResponder,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { useReducedEffects } from '../glass/GlassBackground';
import { Icon, IconName } from '../Icon';

/** Fraction of the track the handle must cross before release confirms. */
const CONFIRM_AT = 0.8;
const INSET = 4;

interface SwipeSettings {
  maxTravel: number;
  disabled: boolean;
  confirmHaptic: boolean;
  resetAfterMs: number;
  onConfirm: () => void;
}

class SwipeController {
  private settings: SwipeSettings = {
    maxTravel: 0,
    disabled: false,
    confirmHaptic: true,
    resetAfterMs: 900,
    onConfirm: () => undefined,
  };
  private armed = false;
  private done = false;
  private resetTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly x: Animated.Value;
  private readonly setDone: (done: boolean) => void;
  readonly responder: { panHandlers: GestureResponderHandlers };

  constructor(x: Animated.Value, setDone: (done: boolean) => void) {
    this.x = x;
    this.setDone = setDone;
    this.responder = PanResponder.create({
      onStartShouldSetPanResponder: () => this.canDrag(),
      onMoveShouldSetPanResponder: (_e, g) => this.canDrag() && Math.abs(g.dx) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        this.armed = false;
      },
      onPanResponderMove: (_e, g) => {
        const max = this.settings.maxTravel;
        const next = Math.min(max, Math.max(0, g.dx));
        this.x.setValue(next);
        const armed = max > 0 && next >= max * CONFIRM_AT;
        if (armed !== this.armed) {
          this.armed = armed;
          if (armed) void Haptics.selectionAsync().catch(() => undefined);
        }
      },
      onPanResponderRelease: (_e, g) => {
        const flung = g.vx > 1.1 && g.dx > this.settings.maxTravel * 0.45;
        if (this.armed || flung) this.confirm();
        else this.springBack();
      },
      onPanResponderTerminate: () => this.springBack(),
    });
  }

  sync(settings: SwipeSettings) {
    this.settings = settings;
  }

  private canDrag() {
    return !this.settings.disabled && !this.done;
  }

  private springBack() {
    this.armed = false;
    Animated.spring(this.x, {
      toValue: 0,
      useNativeDriver: true,
      damping: 16,
      stiffness: 220,
      mass: 0.8,
    }).start();
  }

  confirm() {
    if (this.done || this.settings.disabled) return;
    const { confirmHaptic, maxTravel, onConfirm, resetAfterMs } = this.settings;
    this.done = true;
    this.setDone(true);
    if (confirmHaptic) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
    }
    Animated.timing(this.x, {
      toValue: maxTravel,
      duration: 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onConfirm();
      this.resetTimer = setTimeout(() => {
        this.resetTimer = null;
        this.done = false;
        this.setDone(false);
        this.springBack();
      }, resetAfterMs);
    });
  }

  dispose() {
    if (this.resetTimer) clearTimeout(this.resetTimer);
  }
}

interface SwipeToConfirmProps {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  /** `onInk` sits on the blue hero cards; `primary` sits on normal surfaces and sheets. */
  tone?: 'primary' | 'onInk';
  icon?: IconName;
  height?: number;
  /** Success buzz on confirm. Turn off when the confirm handler already gives haptics. */
  confirmHaptic?: boolean;
  /** How long the handle rests at the end before sliding back. */
  resetAfterMs?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Slide-to-confirm track for decisions that must not happen by accident
 * (go online, accept ride). Screen-reader users confirm with a double tap.
 */
export function SwipeToConfirm({
  label,
  onConfirm,
  disabled = false,
  tone = 'primary',
  icon = 'ChevronsRight',
  height = 60,
  confirmHaptic = true,
  resetAfterMs = 900,
  accessibilityLabel,
  style,
}: SwipeToConfirmProps) {
  const { colors, typography } = useTheme();
  const reduced = useReducedEffects();
  const [x] = useState(() => new Animated.Value(0));
  const [shimmer] = useState(() => new Animated.Value(0));
  const [trackWidth, setTrackWidth] = useState(0);
  const [done, setDone] = useState(false);

  const handleSize = height - INSET * 2;
  const maxTravel = Math.max(0, trackWidth - handleSize - INSET * 2);

  // The gesture controller lives outside React state so the pan handlers always see
  // fresh props. Props are pushed into it from an effect, never read during render.
  const [controller] = useState(() => new SwipeController(x, setDone));
  useEffect(() => {
    controller.sync({ maxTravel, disabled, confirmHaptic, resetAfterMs, onConfirm });
  }, [controller, maxTravel, disabled, confirmHaptic, resetAfterMs, onConfirm]);
  useEffect(() => () => controller.dispose(), [controller]);

  // Idle shimmer that hints at the swipe direction.
  useEffect(() => {
    if (reduced || disabled || done || trackWidth === 0) {
      shimmer.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(900),
      ]),
{ iterations: -1, resetBeforeIteration: true },    );
    loop.start();
    return () => loop.stop();
  }, [reduced, disabled, done, trackWidth, shimmer]);

  const onInk = tone === 'onInk';
  const trackColor = onInk ? 'rgba(255,255,255,0.16)' : colors.primarySoft;
  const trackBorder = onInk ? 'rgba(255,255,255,0.28)' : colors.primary;
  const fillColor = onInk ? 'rgba(255,255,255,0.22)' : colors.primary;
  const handleColor = onInk ? colors.onInk : colors.primary;
  const handleIconColor = onInk ? colors.primary : colors.onPrimary;
  const labelColor = onInk ? colors.onInk : colors.primary;

  const fadeRange = Math.max(1, maxTravel * 0.6);
  const labelOpacity = x.interpolate({
    inputRange: [0, fadeRange],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const fillShift = Animated.add(x, handleSize + INSET * 2 - trackWidth);
  const shimmerShift = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-90, Math.max(0, trackWidth)],
  });

  const onLayout = (e: LayoutChangeEvent) => setTrackWidth(e.nativeEvent.layout.width);

  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'activate') controller.confirm();
  };

  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint="Swipe right, or double tap, to confirm"
      accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={onAccessibilityAction}
      onLayout={onLayout}
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor,
          borderColor: trackBorder,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {trackWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: height / 2,
              backgroundColor: fillColor,
              transform: [{ translateX: fillShift }],
            },
          ]}
        />
      ) : null}

      {!reduced && !disabled ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.shimmer, { transform: [{ translateX: shimmerShift }] }]}
        >
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}

      <Animated.View
        pointerEvents="none"
        style={[styles.labelWrap, { paddingLeft: handleSize, opacity: labelOpacity }]}
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={1}
          style={[typography.bodyStrong, { color: labelColor, letterSpacing: 0.2 }]}
        >
          {label}
        </Text>
      </Animated.View>

      <Animated.View
        {...controller.responder.panHandlers}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={[
          styles.handle,
          {
            top: INSET,
            left: INSET,
            width: handleSize,
            height: handleSize,
            borderRadius: handleSize / 2,
            backgroundColor: handleColor,
            transform: [{ translateX: x }],
          },
        ]}
      >
        <Icon name={done ? 'Check' : icon} size={24} color={handleIconColor} strokeWidth={2.4} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 90,
  },
  labelWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 12,
  },
  handle: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0A2A66',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
});
