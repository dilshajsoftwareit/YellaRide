import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React, { useEffect, useState } from 'react';
import { Animated, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE, duration, easing, pressScale, spring } from '../../theme';
import { haptics } from '../../utils/haptics';
import { useReducedEffects } from './GlassBackground';

const PILL_W = 56;
const PILL_H = 32;

/**
 * Docked bottom navigation with a sliding active pill, springy icon lift,
 * label colour cross-fade and a selection haptic.
 * Same props/name as before, so MainTabs needs no changes.
 */
export function GlassTabBar({
  state,
  descriptors,
  navigation,
  insets,
}: BottomTabBarProps & { blur?: boolean }) {
  const { colors, typography, elevation } = useTheme();
  const reduced = useReducedEffects();
  const [barWidth, setBarWidth] = useState(0);
  const [pillX] = useState(() => new Animated.Value(0));
  const routeCount = state.routes.length;
  const itemWidth = barWidth > 0 ? (barWidth - H_PAD * 2) / routeCount : 0;

  useEffect(() => {
    if (!itemWidth) return;
    const target = H_PAD + state.index * itemWidth + (itemWidth - PILL_W) / 2;
    if (reduced) {
      pillX.setValue(target);
    } else {
      Animated.spring(pillX, { toValue: target, ...spring.slide }).start();
    }
  }, [itemWidth, pillX, reduced, state.index]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Math.abs(w - barWidth) > 0.5) {
      setBarWidth(w);
      // Snap without animating on first layout.
      pillX.setValue(H_PAD + state.index * ((w - H_PAD * 2) / routeCount) + ((w - H_PAD * 2) / routeCount - PILL_W) / 2);
    }
  };

  return (
    <View
      onLayout={onLayout}
      style={[
        styles.bar,
        elevation.md,
        {
          backgroundColor: colors.navBar,
          borderTopColor: colors.navBarBorder,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      {itemWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            {
              backgroundColor: colors.powderAccent,
              transform: [{ translateX: pillX }],
            },
          ]}
        />
      ) : null}

      {state.routes.map((route, index) => {
        const selected = state.index === index;
        const options = descriptors[route.key].options;
        const title = typeof options.title === 'string' ? options.title : route.name;
        const iconColor = selected ? colors.primary : colors.navIdle;

        return (
          <TabItem
            key={route.key}
            selected={selected}
            reduced={reduced}
            title={title}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? title}
            icon={options.tabBarIcon?.({ focused: selected, color: iconColor, size: 22 })}
            activeColor={colors.primary}
            idleColor={colors.navIdle}
            labelStyle={typography.caption}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!selected && !event.defaultPrevented) {
                haptics.selection();
                navigation.navigate(route.name, route.params);
              }
            }}
          />
        );
      })}
    </View>
  );
}

const H_PAD = 6;

function TabItem({
  selected,
  reduced,
  title,
  accessibilityLabel,
  icon,
  activeColor,
  idleColor,
  labelStyle,
  onPress,
  onLongPress,
}: {
  selected: boolean;
  reduced: boolean;
  title: string;
  accessibilityLabel: string;
  icon: React.ReactNode;
  activeColor: string;
  idleColor: string;
  labelStyle: object;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const [focus] = useState(() => new Animated.Value(selected ? 1 : 0));
  const [press] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) {
      focus.setValue(selected ? 1 : 0);
      return;
    }
    Animated.timing(focus, {
      toValue: selected ? 1 : 0,
      duration: duration.base,
      easing: easing.out,
      useNativeDriver: true,
    }).start();
  }, [focus, reduced, selected]);

  const iconLift = focus.interpolate({ inputRange: [0, 1], outputRange: [0, -1] });
  const iconScale = focus.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      hitSlop={2}
      onLongPress={onLongPress}
      onPress={onPress}
      onPressIn={() => {
        if (!reduced) Animated.spring(press, { toValue: pressScale.icon, ...spring.press }).start();
      }}
      onPressOut={() => Animated.spring(press, { toValue: 1, ...spring.release }).start()}
      style={styles.item}
    >
      <Animated.View
        style={[
          styles.iconWrap,
          { transform: [{ translateY: iconLift }, { scale: Animated.multiply(iconScale, press) }] },
        ]}
      >
        {icon}
      </Animated.View>
      {/* Two stacked labels cross-fade so colour change stays on the native driver. */}
      <View>
        <Animated.Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={1}
          style={[
            labelStyle,
            styles.label,
            {
              color: idleColor,
              fontWeight: '500',
              opacity: focus.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            },
          ]}
        >
          {title}
        </Animated.Text>
        <Animated.Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={1}
          style={[
            labelStyle,
            styles.label,
            StyleSheet.absoluteFill,
            { color: activeColor, fontWeight: '600', opacity: focus },
          ]}
        >
          {title}
        </Animated.Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: H_PAD,
    paddingTop: 8,
  },
  pill: {
    position: 'absolute',
    top: 8,
    left: 0,
    width: PILL_W,
    height: PILL_H,
    borderRadius: PILL_H / 2,
  },
  item: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 3,
    paddingHorizontal: 2,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: PILL_W,
    height: PILL_H,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
});