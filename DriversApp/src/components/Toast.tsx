import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { CONTENT_MAX_WIDTH, MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon, IconName } from './Icon';
import { GlassBackdrop } from './glass/GlassBackground';

export function ToastHost() {
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);
  const { colors, radii, spacing, typography, elevation } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => clearToast(), 3200);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) return null;

  const toneMap: Record<
    typeof toast.variant,
    { bg: string; fg: string; border: string; icon: IconName }
  > = {
    info: { bg: colors.glassFrosted, fg: colors.primaryDark, border: colors.glassBorder, icon: 'Info' },
    success: {
      bg: colors.onlineSoft,
      fg: colors.online,
      border: colors.glassBorder,
      icon: 'CheckCircle2',
    },
    warning: {
      bg: colors.warningSoft,
      fg: colors.warning,
      border: colors.glassBorder,
      icon: 'AlertTriangle',
    },
    danger: {
      bg: colors.danger,
      fg: colors.onDanger,
      border: colors.danger,
      icon: 'AlertCircle',
    },
  };

  const tone = toneMap[toast.variant];

  return (
    <View
      pointerEvents="none"
      style={[
        styles.container,
        {
          top: insets.top + spacing.sm,
          paddingHorizontal: spacing.md,
        },
      ]}
    >
      <View
        style={[
          styles.pill,
          elevation.md,
          {
            backgroundColor: tone.bg,
            borderWidth: 1,
            borderColor: tone.border,
            borderRadius: radii.pill,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            gap: spacing.xs,
            overflow: 'hidden',
          },
        ]}
      >
        {toast.variant !== 'danger' ? <GlassBackdrop intensity={24} /> : null}
        <Icon name={tone.icon} size={18} color={tone.fg} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.bodyStrong, { color: tone.fg, flex: 1 }]}
        >
          {toast.text}
        </Text>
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
  pill: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
  },
});
