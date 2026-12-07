import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { CONTENT_MAX_WIDTH } from '../../theme';
import { GlassBackdrop } from './GlassBackground';
import { GlassPressable as Pressable } from './GlassPressable';

/**
 * Drivio floating frosted pill bottom navigation (exact circular 5-item layout from reference):
 * - Left: Home, Rides (Car)
 * - Right: Earnings/Wallet, Account/Profile
 */
export function GlassTabBar({
  state,
  descriptors,
  navigation,
  insets,
  blur = true,
}: BottomTabBarProps & { blur?: boolean }) {
  const { colors, radii } = useTheme();

  const renderTab = (r: (typeof state.routes)[number], i: number) => {
    const active = i === state.index;
    const o = descriptors[r.key].options;
    return (
      <Pressable
        key={r.key}
        accessibilityRole="tab"
        accessibilityLabel={o.tabBarAccessibilityLabel ?? o.title ?? r.name}
        accessibilityState={{ selected: active }}
        hitSlop={4}
        onLongPress={() => navigation.emit({ type: 'tabLongPress', target: r.key })}
        onPress={() => {
          const e = navigation.emit({
            type: 'tabPress',
            target: r.key,
            canPreventDefault: true,
          });
          if (!active && !e.defaultPrevented) navigation.navigate(r.name, r.params);
        }}
        style={styles.tab}
      >
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: active ? colors.primary : colors.glassTile,
              borderColor: active ? colors.primary : colors.glassBorder,
              borderWidth: 1,
              shadowColor: active ? colors.primary : colors.glassShadow,
              shadowOpacity: active ? 0.34 : 0.06,
              shadowRadius: active ? 12 : 6,
              shadowOffset: { width: 0, height: 4 },
            },
          ]}
        >
          {o.tabBarIcon?.({
            focused: active,
            color: active ? colors.onPrimary : colors.textPrimary,
            size: 20,
          })}
        </View>
      </Pressable>
    );
  };

  return (
    <>
      <View
        style={{
          width: '92%',
          maxWidth: Math.min(360, CONTENT_MAX_WIDTH),
          alignSelf: 'center',
          marginBottom: Math.max(12, insets.bottom),
          paddingHorizontal: 10,
          paddingVertical: 8,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderRadius: radii.pill,
          borderWidth: 1,
          borderColor: colors.glassBorder,
          backgroundColor: colors.glassFrosted,
          shadowColor: colors.glassShadow,
          shadowOpacity: colors.mode === 'dark' ? 0.28 : 0.14,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 10 },
          overflow: 'hidden',
        }}
      >
        {blur ? <GlassBackdrop intensity={26} radius={radii.pill} /> : null}

        {state.routes.map((r, idx) => renderTab(r, idx))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  tab: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
