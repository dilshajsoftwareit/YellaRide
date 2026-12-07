import React, { useEffect, useState } from 'react';
import { Animated, I18nManager, Text, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { useReducedEffects } from './GlassBackground';
import { GlassPressable as Pressable } from './GlassPressable';

export function GlassSegmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors, layout, typography } = useTheme();
  const [width, setWidth] = useState(0);
  const [offset] = useState(() => new Animated.Value(0));
  const reduced = useReducedEffects();
  const PAD = 3;
  const cell = Math.max(0, width - PAD * 2) / Math.max(1, options.length);
  const index = options.findIndex((o) => o.value === value);

  useEffect(() => {
    const selectedIndex = Math.max(0, index);
    const toValue = I18nManager.isRTL
      ? Math.max(0, width - PAD * 2 - cell - selectedIndex * cell)
      : selectedIndex * cell;
    if (reduced) {
      offset.setValue(toValue);
      return;
    }
    const a = Animated.spring(offset, { toValue, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [offset, index, cell, width, reduced]);

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        borderRadius: 999,
        padding: PAD,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surfaceTinted,
        marginVertical: 8,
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
          borderRadius: 999,
          backgroundColor: colors.primary,
          shadowColor: colors.primary,
          shadowOpacity: 0.14,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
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
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              minHeight: layout.hitTargetMin,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 6,
            }}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={2}
              style={[
                typography.caption,
                {
                  color: selected ? colors.onPrimary : colors.textPrimary,
                  fontWeight: selected ? '700' : '600',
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
