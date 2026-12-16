import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, I18nManager, Pressable, Text, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { useReducedEffects } from './GlassBackground';

export function GlassSegmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors, layout, radii, typography } = useTheme();
  const [width, setWidth] = useState(0);
  const [offset] = useState(() => new Animated.Value(0));
  const placed = useRef(false);
  const reduced = useReducedEffects();
  const PAD = 3;
  const cell = Math.max(0, width - PAD * 2) / Math.max(1, options.length);
  const index = options.findIndex((o) => o.value === value);

  useEffect(() => {
    const selectedIndex = Math.max(0, index);
    const toValue = I18nManager.isRTL
      ? Math.max(0, width - PAD * 2 - cell - selectedIndex * cell)
      : selectedIndex * cell;
    // First layout: snap into place so the pill doesn't slide in on mount.
    if (reduced || !placed.current) {
      offset.setValue(toValue);
      if (width > 0) placed.current = true;
      return;
    }
    const a = Animated.spring(offset, {
      toValue,
      damping: 16,
      stiffness: 220,
      mass: 0.8,
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [offset, index, cell, width, reduced]);

  const select = (v: T) => {
    if (v === value) return;
    Haptics.selectionAsync().catch(() => {});
    onChange(v);
  };

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        borderRadius: radii.pill,
        padding: PAD,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        backgroundColor: colors.inputFill,
        marginVertical: 10,
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: PAD,
          bottom: PAD,
          left: PAD,
          width: cell,
          borderRadius: radii.pill,
          backgroundColor: colors.primary,
          transform: [{ translateX: offset }],
        }}
      />
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            onPress={() => select(o.value)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: layout.hitTargetMin,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 6,
              opacity: pressed && !selected ? 0.6 : 1,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={2}
              style={[
                typography.caption,
                {
                  color: selected ? colors.onPrimary : colors.textSecondary,
                  fontWeight: selected ? '600' : '500',
                  textAlign: 'center',
                },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}