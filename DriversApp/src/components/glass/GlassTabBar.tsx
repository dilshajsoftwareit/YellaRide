import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAndroidKeyboard } from '../../hooks/useAndroidKeyboard';
import { useTheme } from '../../hooks/useTheme';
import { useUiText } from '../../i18n/useUiText';
import { useAppStore } from '../../store/useAppStore';
import { Icon } from '../Icon';

export function GlassTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const ui = useUiText();
  const isOnline = useAppStore(s => Boolean(s.driver?.isOnline));
  const activeRide = useAppStore(s => s.activeRide);
  const keyboardOpen = useAndroidKeyboard();
  if (keyboardOpen) return null;
  const active = state.routes[state.index].name;
  const selectedName = active === 'ScheduledTab' ? 'RidesTab' : active;
  const accent = colors.mode === 'dark' ? colors.goldOnInk : colors.primary;
  const visibleRoutes = state.routes.filter(r => ['HomeTab', 'RidesTab', 'EarningsTab', 'AccountTab'].includes(r.name));
  const onlineLabel = ui(isOnline ? 'Go offline' : 'Go online');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.navBar, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 5 }}>
      {visibleRoutes.map(route => {
        const selected = selectedName === route.name;
        const options = descriptors[route.key].options;
        const color = selected ? accent : colors.navIdle;
        return (
          <React.Fragment key={route.key}>
            {route.name === 'EarningsTab' ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t(isOnline ? 'home.goOffline' : 'home.goOnline')}
                disabled={Boolean(activeRide)} accessibilityState={{ disabled: Boolean(activeRide) }}
                onPress={() => navigation.navigate('HomeTab', { screen: 'Home', pop: true, params: { onlineAction: isOnline ? 'offline' : 'online' } })}
                style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 2, height: 52, zIndex: 1, opacity: activeRide ? 0.5 : pressed ? 0.7 : 1 })}>
                <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: isOnline ? '#E6F0FF' : '#0B408E', borderWidth: 3, borderColor: isOnline ? '#A7C2E8' : '#FFC928', alignItems: 'center', justifyContent: 'center', elevation: 5, flexShrink: 0 }}>
                  {isOnline ? <Icon name="Power" size={27} color="#0B408E" /> : <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '900', letterSpacing: 0.5 }}>GO</Text>}
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: accent, fontSize: 11, fontWeight: '800' }}>{onlineLabel}</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="tab" accessibilityLabel={options.title} accessibilityState={{ selected }}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!event.defaultPrevented && active !== route.name) navigation.navigate(route.name);
              }}
              style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 3, minHeight: 52, opacity: pressed ? 0.65 : 1 })}>
              <View style={{ width: 19, height: 3, borderRadius: 2, backgroundColor: selected ? colors.goldOnInk : 'transparent', marginBottom: 2 }} />
              <View style={{ height: 26, alignItems: 'center', justifyContent: 'center' }}>
                {options.tabBarIcon?.({ focused: selected, color, size: 24 })}
              </View>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color, fontSize: 12, fontWeight: selected ? '700' : '500' }}>{options.title ?? route.name}</Text>
            </Pressable>
          </React.Fragment>
        );
      })}
    </View>
  );
}
