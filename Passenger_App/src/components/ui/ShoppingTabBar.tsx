import React, { useEffect } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useAnimatedValue, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const tabs = ['Minutes', 'Categories', 'Buy Again', 'Orders'] as const;
export type ShoppingTab = typeof tabs[number];
const crimson = '#B5125B';
const grey = '#6B6B6B';
const capsule = '#E6E7EB';
export const shoppingBarSpace = 56 + 12;

function Icon({ tab, active }: { tab: ShoppingTab; active: boolean }) {
  const color = active ? crimson : grey;
  const detail = active ? '#FFFFFF' : color;
  const fill = active ? color : 'none';
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" stroke={color} strokeWidth={1.75}
      fill={fill} strokeLinecap="round" strokeLinejoin="round">
      {tab === 'Minutes' && <>
        <Path d="M10 2h4M12 2v3m6 2 1.5-1.5" />
        <Circle cx={12} cy={13.5} r={8.5} />
        <Path d="M13.5 8.5 9 14h3.5L11 18.5l4.5-6H12z" fill={detail} stroke={detail} strokeWidth={1} />
      </>}
      {tab === 'Categories' && [3, 13.5].flatMap(x => [3, 13.5].map(y =>
        <Rect key={x + '-' + y} x={x} y={y} width={7.5} height={7.5} rx={2} />
      ))}
      {tab === 'Buy Again' && <>
        <Path d="M8 7V6a4 4 0 0 1 8 0v1" fill="none" />
        <Path d="M4.5 7h15l1 12a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z" />
        <Path d="M15 12a3.6 3.6 0 1 0 .3 3.6M15 9.8v2.7h-2.7" stroke={detail} fill="none" />
      </>}
      {tab === 'Orders' && <>
        <Path d="M4.5 3h15v18L16 19l-4 2-4-2-3.5 2z" />
        <Path d="M8.5 8h7m-7 4h7m-7 4H12" stroke={detail} />
      </>}
    </Svg>
  );
}

type Props = { active: ShoppingTab; onSelect: (tab: ShoppingTab) => void };

export function ShoppingTabBar({ active, onSelect }: Props) {
  const { width } = useWindowDimensions();
  const { bottom, left, right } = useSafeAreaInsets();
  const available = width - 2 * Math.max(left, right);
  const barWidth = Math.max(200, Math.min(available - 24, Math.max(240, available * 0.72)));
  const slot = (barWidth - 8) / tabs.length;
  const index = tabs.indexOf(active);
  const position = useAnimatedValue(index);

  useEffect(() => {
    const slide = Animated.timing(position, {
      toValue: index, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    slide.start();
    return () => slide.stop();
  }, [index, position]);

  return (
    <View role="tablist" style={[styles.bar, { bottom: bottom + 12, width: barWidth }]}>
      <Animated.View pointerEvents="none" style={[styles.highlight, {
        width: slot, transform: [{ translateX: Animated.multiply(position, slot) }],
      }]} />
      {tabs.map((tab, i) => {
        const selected = tab === active;
        const scale = position.interpolate({
          inputRange: [i - 1, i, i + 1], outputRange: [1, 1.09, 1], extrapolate: 'clamp',
        });
        return (
          <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected }}
            onPress={() => onSelect(tab)} style={styles.tab}>
            <Animated.View style={{ transform: [{ scale }] }}>
              <Icon tab={tab} active={selected} />
            </Animated.View>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, selected && styles.selected]}>{tab}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', height: 56,
    padding: 4, borderRadius: 28, backgroundColor: '#FFFFFF',
    boxShadow: '0px 6px 16px rgba(0,0,0,0.18)',
  },
  highlight: { position: 'absolute', left: 4, top: 4, height: 48, borderRadius: 24, backgroundColor: capsule },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 14, textAlign: 'center', color: grey, maxWidth: '100%' },
  selected: { fontWeight: '700', color: crimson },
});
