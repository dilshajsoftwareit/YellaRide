import { createBottomTabNavigator, type BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { View, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { useAppTheme } from '../theme/ThemeProvider';
import { useLanguage } from '../i18n/LanguageProvider';
import HomeScreen from '../screens/home/HomeScreen';
import TravelScreen from '../screens/travel/TravelScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import MyRidesScreen from '../screens/profile/MyRidesScreen';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainTabParamList, RootStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  Ride: 'home-outline',
  Travel: 'airplane-outline',
  'My Rides': 'time-outline',
  Profile: 'person-outline',
};

function ScheduleRideTab() {
  return null;
}

function MyRidesTab({ navigation, route }: BottomTabScreenProps<MainTabParamList, 'My Rides'>) {
  const stackNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  if (!stackNavigation) throw new Error('The My Rides tab requires the root stack navigator.');
  return <MyRidesScreen navigation={stackNavigation} route={route} isTab />;
}

export default function MainTabs() {
  useAppTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();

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
          tabBarStyle: {
            height: 64 + insets.bottom,
            paddingBottom: insets.bottom + 4,
            paddingTop: 4,
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.border,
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
      <Tab.Screen name="My Rides" component={MyRidesTab} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  iconWrap: { minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  indicator: { width: 20, height: 3, borderRadius: 2, marginTop: 2, backgroundColor: 'transparent' },
  indicatorActive: { backgroundColor: colors.power },
});
