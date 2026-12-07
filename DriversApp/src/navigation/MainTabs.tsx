import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { GlassTabBar } from '../components/glass/GlassTabBar';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, IconName } from '../components';
import { useTheme } from '../hooks/useTheme';
import { RideRequestSheet } from '../screens/ride/RideRequestSheet';
import { useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { AccountStack } from './AccountStack';
import { EarningsStack } from './EarningsStack';
import { HomeStack } from './HomeStack';
import { RidesStack } from './RidesStack';
import { ScheduledStack } from './ScheduledStack';
import { MainTabsParamList } from './types';

const Tab = createBottomTabNavigator<MainTabsParamList>();

function TabBarIcon({
  name,
  focused,
  color,
  size,
  hasBadge,
  badgeCount,
}: {
  name: IconName;
  focused: boolean;
  color: string;
  size: number;
  hasBadge?: boolean;
  badgeCount?: number;
}) {
  const { colors, radii } = useTheme();
  return (
    <View style={[styles.pillWrap, { borderRadius: radii.pill }]}>
      <Icon name={name} size={Math.min(size, 20)} color={color} />
      {badgeCount && badgeCount > 0 ? (
        <View
          style={[
            styles.countBadge,
            {
              backgroundColor: colors.danger,
              borderColor: focused ? colors.onPrimary : colors.surface,
            },
          ]}
        >
          <Text
            style={{
              color: colors.onDanger,
              fontSize: 9,
              fontWeight: '800',
              lineHeight: 11,
            }}
          >
            {badgeCount > 9 ? '9+' : String(badgeCount)}
          </Text>
        </View>
      ) : hasBadge ? (
        <View
          style={[
            styles.badge,
            {
              backgroundColor: colors.danger,
              borderColor: focused ? colors.onPrimary : colors.surface,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

export function MainTabs() {
  const { colors } = useTheme();

  const { t } = useTranslation();
  const unreadNotifications = useAppStore((s) => s.notifications.filter((n) => !n.read).length);
  const unreadWalletNotifications = useWalletPrototypeStore(
    (s) => s.notifications.filter((n) => !n.read).length,
  );
  const incomingCount = useAppStore((s) => (s.incomingRide ? 1 : 0));
  const scheduledOffersCount = useAppStore((s) => s.scheduledOffers.length);

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        backBehavior="history"
        tabBar={(props) => <GlassTabBar {...props} blur={!incomingCount} />}
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.onPrimary,
          tabBarInactiveTintColor: colors.textMuted,
        }}
      >
        <Tab.Screen
          name="HomeTab"
          component={HomeStack}
          options={{
            title: t('tabs.home'),
            tabBarIcon: ({ focused, color, size }) => (
              <TabBarIcon
                name="Home"
                focused={focused}
                color={color}
                size={size}
                hasBadge={unreadNotifications > 0 || incomingCount > 0}
              />
            ),
          }}
        />
        <Tab.Screen
          name="RidesTab"
          component={RidesStack}
          options={{
            title: t('tabs.rides'),
            tabBarIcon: ({ focused, color, size }) => (
              <TabBarIcon name="Route" focused={focused} color={color} size={size} />
            ),
          }}
        />
        <Tab.Screen
          name="ScheduledTab"
          component={ScheduledStack}
          options={{
            title: t('tabs.scheduled'),
            tabBarBadge: scheduledOffersCount > 0 ? scheduledOffersCount : undefined,
            tabBarIcon: ({ focused, color, size }) => (
              <TabBarIcon
                name="Calendar"
                focused={focused}
                color={color}
                size={size}
                badgeCount={scheduledOffersCount}
              />
            ),
          }}
        />
        <Tab.Screen
          name="EarningsTab"
          component={EarningsStack}
          options={{
            title: t('tabs.earnings'),
            tabBarBadge: unreadWalletNotifications > 0 ? unreadWalletNotifications : undefined,
            tabBarIcon: ({ focused, color, size }) => (
              <TabBarIcon
                name="Wallet"
                focused={focused}
                color={color}
                size={size}
                hasBadge={unreadWalletNotifications > 0}
              />
            ),
          }}
        />
        <Tab.Screen
          name="AccountTab"
          component={AccountStack}
          options={{
            title: t('tabs.account'),
            tabBarIcon: ({ focused, color, size }) => (
              <TabBarIcon name="User" focused={focused} color={color} size={size} />
            ),
          }}
        />
      </Tab.Navigator>
      <RideRequestSheet />
    </View>
  );
}

const styles = StyleSheet.create({
  pillWrap: {
    minWidth: 48,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 3,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
  },
  countBadge: {
    position: 'absolute',
    top: 1,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
});
