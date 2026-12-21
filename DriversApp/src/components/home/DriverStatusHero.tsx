import { useUiText } from '../../i18n/useUiText';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { AppButton } from '../AppButton';
import { Card } from '../Card';
import { AnimatedNumber } from '../DrivioControls';
import { useReducedEffects } from '../glass/GlassBackground';
import { Icon } from '../Icon';
import { PulseHalo } from '../motion/PulseHalo';
import { SwipeToConfirm } from '../motion/SwipeToConfirm';

interface DriverStatusHeroProps {
  isOnline: boolean;
  netEarnings: number;
  formatMoney: (n: number) => string;
  tripsLabel: string;
  goalLabel: string;
  /** 0–1 */
  goalProgress: number;
  canGoOnline: boolean;
  /** Shown on the slider when going online is blocked (the fix lives in the card below). */
  blockedLabel?: string;
  goOnlineLabel: string;
  goOfflineLabel: string;
  onGoOnline: () => void;
  onGoOffline: () => void;
}

/**
 * Home hero: today's earnings, goal progress and the online switch.
 * Offline: slide to go online, so a pocket tap can't do it.
 * Online: a radar pulse shows the app is looking for rides.
 */
export function DriverStatusHero({
  isOnline,
  netEarnings,
  formatMoney,
  tripsLabel,
  goalLabel,
  goalProgress,
  canGoOnline,
  blockedLabel,
  goOnlineLabel,
  goOfflineLabel,
  onGoOnline,
  onGoOffline,
}: DriverStatusHeroProps) {
  const ui = useUiText();
  const { colors, typography } = useTheme();
  const reduced = useReducedEffects();
  const [goal] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const target = Math.max(0, Math.min(1, goalProgress));
    if (reduced) {
      goal.setValue(target);
      return;
    }
    const anim = Animated.timing(goal, {
      toValue: target,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [goalProgress, reduced, goal]);

  const goalWidth = goal.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Card ink animateIn padding={18} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.earnings}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.onInkMuted }]}
          >{ui("Today’s net earnings")}</Text>
          <AnimatedNumber
            value={netEarnings}
            format={formatMoney}
            style={[
              typography.largeNumber,
              { color: colors.onInk, fontSize: 36, lineHeight: 42, letterSpacing: -0.5 },
            ]}
          />
        </View>

        <View style={styles.statusCol}>
          <PulseHalo color={colors.onInk} size={46} active={isOnline}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: isOnline ? colors.onInk : 'rgba(255,255,255,0.14)',
                  borderColor: isOnline ? colors.onInk : 'rgba(255,255,255,0.3)',
                },
              ]}
            >
              <Icon
                name={isOnline ? 'Navigation' : 'Power'}
                size={20}
                color={isOnline ? colors.primary : colors.onInk}
                strokeWidth={2.2}
              />
            </View>
          </PulseHalo>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.onInk, fontWeight: '700' }]}
          >
            {isOnline ? 'Online' : 'Offline'}
          </Text>
        </View>
      </View>

      <View style={styles.goalBlock}>
        <View style={styles.goalTrack}>
          <Animated.View
            style={[styles.goalFill, { width: goalWidth, backgroundColor: colors.onInk }]}
          />
        </View>
        <View style={styles.goalRow}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[typography.caption, { color: colors.onInkMuted, flexShrink: 1 }]}
          >
            {tripsLabel}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[typography.caption, { color: colors.onInk, fontWeight: '600' }]}
          >
            {goalLabel}
          </Text>
        </View>
      </View>

      {isOnline ? (
        <View style={styles.onlineBlock}>
          <Text
            accessibilityLiveRegion="polite"
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.onInk }]}
          >{ui("Finding rides near you")}</Text>
          <AppButton
            label={goOfflineLabel}
            variant="secondary"
            icon="Moon"
            style={{ height: 48 }}
            onPress={onGoOffline}
          />
        </View>
      ) : (
        <SwipeToConfirm
          tone="onInk"
          label={canGoOnline ? goOnlineLabel : (blockedLabel ?? goOnlineLabel)}
          accessibilityLabel={goOnlineLabel}
          disabled={!canGoOnline}
          confirmHaptic={false}
          onConfirm={onGoOnline}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14, marginBottom: 12 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  earnings: { flex: 1, minWidth: 0, gap: 2 },
  statusCol: { alignItems: 'center', gap: 6, paddingTop: 2, paddingHorizontal: 4 },
  statusBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalBlock: { gap: 6 },
  goalTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  goalFill: { height: '100%', borderRadius: 3 },
  goalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  onlineBlock: { gap: 10 },
});
