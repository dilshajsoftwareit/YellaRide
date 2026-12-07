import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';
import { useReducedEffects } from './glass/GlassBackground';
import { GlassPressable as Pressable } from './glass/GlassPressable';
import { Icon } from './Icon';

export { ArcDial as ProgressRing } from './glass/ArcDial';

export function Checkbox({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label?: string;
}) {
  const { colors, radii, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label ?? 'Checkbox'}
      onPress={onToggle}
      style={styles.selectRow}
    >
      <View
        style={[
          styles.checkBox,
          {
            borderRadius: radii.xs,
            borderColor: checked ? colors.primary : colors.borderStrong,
            backgroundColor: checked ? colors.primary : colors.glassTile,
          },
        ]}
      >
        {checked ? <Icon name="Check" size={14} color={colors.onPrimary} strokeWidth={2.2} /> : null}
      </View>
      {label ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textPrimary, flex: 1 }]}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function Radio({
  selected,
  onSelect,
  label,
}: {
  selected: boolean;
  onSelect: () => void;
  label?: string;
}) {
  const { colors, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label ?? 'Radio button'}
      onPress={onSelect}
      style={styles.selectRow}
    >
      <View
        style={[
          styles.radioOuter,
          {
            borderColor: selected ? colors.primary : colors.borderStrong,
            backgroundColor: colors.glassTile,
          },
        ]}
      >
        {selected ? <View style={[styles.radioInner, { backgroundColor: colors.primary }]} /> : null}
      </View>
      {label ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textPrimary, flex: 1 }]}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Smooth count-up formatter for hero currency figures (240ms). */
export function AnimatedNumber({
  value,
  format = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`,
  style,
}: {
  value: number;
  format?: (n: number) => string;
  style?: React.ComponentProps<typeof Text>['style'];
}) {
  const reduced = useReducedEffects();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduced) return;
    const startVal = value * 0.85;
    const duration = 260;
    const startTime = Date.now();
    let frame: ReturnType<typeof requestAnimationFrame>;
    const tick = () => {
      const progress = Math.min(1, (Date.now() - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(startVal + (value - startVal) * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} adjustsFontSizeToFit numberOfLines={1} style={style}>
      {format(reduced ? value : display)}
    </Text>
  );
}

const styles = StyleSheet.create({
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 10,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
});
