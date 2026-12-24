import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { pendingRating, claimInvitation } from '../games/rewards';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Alert, View, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { useAppTheme } from '../theme/ThemeProvider';
import { useLanguage } from '../i18n/LanguageProvider';
import HomeScreen from '../screens/home/HomeScreen';
import TravelScreen from '../screens/travel/TravelScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainTabParamList, RootStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  Ride: 'home-outline',
  Travel: 'airplane-outline',
  Profile: 'person-outline',
};

function ScheduleRideTab() {
  return null;
}

export default function MainTabs({navigation}: {navigation: NativeStackNavigationProp<RootStackParamList, 'Main'>}) {
  useFocusEffect(useCallback(() => {
    let active = true;
    async function resumeRide() {
      const pending = await pendingRating();
      if (!active || !navigation.isFocused()) return;
      if (pending) {
        navigation.navigate('Rating', pending);
        return;
      }
      const game = await claimInvitation();
      if (!active || !game || !navigation.isFocused()) return;
      Alert.alert('Ride completed! Play a game', game.name, [
        { text: 'Skip', style: 'cancel' },
        { text: 'Play Now', onPress: () => navigation.navigate('YellaGames', { ride: game.rideId }) },
      ], { cancelable: false });
    }
    void resumeRide().catch(console.warn);
    return () => { active = false; };
  }, [navigation]));
  useAppTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const tabHeight = 64 + insets.bottom;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const label = route.name === 'Ride' ? 'Home' : route.name;
        return {
          headerShown: false,
          tabBarLabel: t(label),
          tabBarAccessibilityLabel: t(label),
          tabBarActiveTintColor: colors.power,
          tabBarInactiveTintColor: colors.muted,
          // Reserve the tab space once, outside each scroll viewport.
          sceneStyle: { paddingBottom: tabHeight, backgroundColor: 'transparent' },
          tabBarStyle: {
            position: 'absolute',
            height: tabHeight,
            paddingBottom: insets.bottom + 4,
            paddingTop: 4,
            backgroundColor: 'transparent',
            borderTopWidth: 0,
            shadowOpacity: 0,
            shadowColor: 'transparent',
            elevation: 0,
          },
          tabBarLabelStyle: { fontSize: route.name === 'Schedule Ride' ? 9 : 11, fontWeight: '600' },
          tabBarIcon: ({ color, size, focused }) => (
            <View style={styles.iconWrap}>
              {route.name === 'Schedule Ride' ? (
                <MaterialCommunityIcons name="calendar-clock" size={size} color={color} />
              ) : (
                <Ionicons name={icons[route.name]} size={size} color={color} />
              )}
              <View style={[styles.indicator, focused && styles.indicatorActive]} />
            </View>
          ),
        };
      }}
    >
      <Tab.Screen name="Ride" component={HomeScreen} />
      <Tab.Screen
        name="Schedule Ride"
        component={ScheduleRideTab}
        listeners={({ navigation }) => ({
          tabPress: (event) => {
            event.preventDefault();
            const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
            if (!rootNavigation) throw new Error('The Schedule Ride tab requires the root stack navigator.');
            rootNavigation.navigate('Search', { later: true });
          },
        })}
      />
      <Tab.Screen name="Travel" component={TravelScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  iconWrap: { minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  indicator: { width: 20, height: 3, borderRadius: 2, marginTop: 2, backgroundColor: 'transparent' },
  indicatorActive: { backgroundColor: colors.power },
});