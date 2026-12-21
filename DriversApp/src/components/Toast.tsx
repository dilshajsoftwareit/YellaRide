import { useUiText } from '../i18n/useUiText';
import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SwipeDismiss } from './SwipeDismiss';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { CONTENT_MAX_WIDTH, MAX_FONT_SCALE_DENSE } from '../theme';
import { useReducedEffects } from './glass/GlassBackground';
import { Icon, IconName } from './Icon';

export function ToastHost() {
  const ui = useUiText();
  const { t } = useTranslation();
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);
  const { colors, radii, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedEffects();
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => clearToast(), 3200);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  // Slide down from the top each time a new message appears.
  useEffect(() => {
    if (!toast) return;
    if (reduced) {
      enter.setValue(1);
      return;
    }
    enter.setValue(0);
    Animated.spring(enter, {
      toValue: 1,
      useNativeDriver: true,
      damping: 14,
      stiffness: 220,
    }).start();
  }, [toast, enter, reduced]);

  if (!toast) return null;

  // Solid, high-contrast colours (no see-through backgrounds).
  const warningText = colors.mode === 'dark' ? '#2A1D05' : '#FFFFFF';
  const toneMap: Record<
    typeof toast.variant,
    { bg: string; fg: string; badge: string; icon: IconName }
  > = {
    info: {
      bg: colors.primaryDark,
      fg: '#FFFFFF',
      badge: 'rgba(255,255,255,0.22)',
      icon: 'Info',
    },
    success: {
      bg: colors.online,
      fg: colors.onOnline,
      badge: 'rgba(255,255,255,0.24)',
      icon: 'CheckCircle2',
    },
    warning: {
      bg: colors.mode === 'dark' ? colors.warningDot : colors.warning,
      fg: warningText,
      badge: 'rgba(255,255,255,0.24)',
      icon: 'AlertTriangle',
    },
    danger: {
      bg: colors.danger,
      fg: colors.onDanger,
      badge: 'rgba(255,255,255,0.24)',
      icon: 'AlertCircle',
    },
  };

  const tone = toneMap[toast.variant];

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.container,
        {
          top: insets.top + spacing.sm,
          paddingHorizontal: spacing.md,
        },
      ]}
    >
      <View style={{ width: '100%', maxWidth: CONTENT_MAX_WIDTH }} pointerEvents="box-none">
      <SwipeDismiss key={toast.id} onDismiss={() => { if (useAppStore.getState().toast?.id === toast.id) clearToast(); }}>
      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: tone.bg,
            borderRadius: radii.lg,
            paddingHorizontal: spacing.md,
            paddingVertical: 14,
            gap: spacing.sm,
            shadowColor: colors.shadowTint,
            opacity: enter,
            transform: [
              { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] }) },
              { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
            ],
          },
        ]}
      >
        <View style={[styles.badge, { backgroundColor: tone.badge }]}>
          <Icon name={tone.icon} size={20} color={tone.fg} strokeWidth={2.4} />
        </View>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.bodyStrong, styles.text, { color: tone.fg }]}
        >
          {ui(toast.text)}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.dismissNotification')} onPress={clearToast} hitSlop={8} style={{ minHeight: 44, minWidth: 32, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="X" size={20} color={tone.fg} />
        </Pressable>
      </Animated.View>
      </SwipeDismiss>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 999,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    fontWeight: '700',
    fontSize: 15,
    lineHeight: 20,
  },
});