import React, { useEffect, useRef, useState } from 'react';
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
            borderColor: checked ? colors.primary : colors.inputBorder,
            backgroundColor: checked ? colors.primary : colors.inputFill,
          },
        ]}
      >
        {checked ? (
          <Icon name="Check" size={14} color={colors.onPrimary} strokeWidth={2.2} />
        ) : null}
      </View>
      {label ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textPrimary, flex: 1 }]}
        >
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
            borderColor: selected ? colors.primary : colors.inputBorder,
            backgroundColor: colors.inputFill,
          },
        ]}
      >
        {selected ? (
          <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />
        ) : null}
      </View>
      {label ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textPrimary, flex: 1 }]}
        >
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Count-up for hero currency figures. Rolls from the previous value to the new one,
 * so a fare landing in today's earnings ticks up instead of restarting from 85%.
 */
export function AnimatedNumber({
  value,
  format = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`,
  style,
  durationMs = 650,
  initialFrom,
  initialDelayMs = 0,
}: {
  value: number;
  format?: (n: number) => string;
  style?: React.ComponentProps<typeof Text>['style'];
  durationMs?: number;
  /** Where the first count-up starts (default 85% of value). Use 0 for a payout reveal. */
  initialFrom?: number;
  /** Wait before the first count-up, e.g. until a success mark has drawn. */
  initialDelayMs?: number;
}) {
  const reduced = useReducedEffects();
  const [display, setDisplay] = useState(() =>
    initialFrom !== undefined && !reduced ? initialFrom : value,
  );
  // First mount counts up from 85% for a gentle reveal; later changes roll from the last value.
  const fromRef = useRef<number | null>(null);

  useEffect(() => {
    if (reduced) {
      fromRef.current = value;
      return;
    }
    const isFirst = fromRef.current === null;
    const startVal = fromRef.current ?? initialFrom ?? value * 0.85;
    fromRef.current = value;
    if (startVal === value) return;
    const duration = isFirst ? (initialFrom !== undefined ? durationMs : 260) : durationMs;
    const startTime = Date.now() + (isFirst ? initialDelayMs : 0);
    let frame: ReturnType<typeof requestAnimationFrame>;
    let completed = false;
    let shown: number | null = null;
    const tick = () => {
      const progress = Math.max(0, Math.min(1, (Date.now() - startTime) / duration));
      const eased = 1 - Math.pow(1 - progress, 3);
      shown = startVal + (value - startVal) * eased;
      setDisplay(shown);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        completed = true;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      // Interrupted (new value, Strict Mode re-run): the next run continues from what was on screen.
      if (!completed) fromRef.current = shown ?? (isFirst ? null : startVal);
    };
    // initialFrom / initialDelayMs only shape the first run, so they are not dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduced, durationMs]);

  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
      adjustsFontSizeToFit
      numberOfLines={1}
      style={[{ fontVariant: ['tabular-nums'] }, style]}
    >
      {format(reduced ? value : display)}
    </Text>
  );
}

const styles = StyleSheet.create({
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    minWidth: 48,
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
