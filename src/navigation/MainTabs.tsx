import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { useAppTheme } from '../theme/ThemeProvider';
import { useLanguage } from '../i18n/LanguageProvider';
import HomeScreen from '../screens/home/HomeScreen';
import AllServicesScreen from '../screens/services/AllServicesScreen';
import TravelScreen from '../screens/travel/TravelScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';

const Tab = createBottomTabNavigator();

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  Ride: 'home-outline',
  'All Services': 'navigate-outline',
  Travel: 'airplane-outline',
  Profile: 'person-outline',
};

export default function MainTabs() {
  useAppTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarLabel: t(route.name),
        tabBarAccessibilityLabel: t(route.name),
        tabBarActiveTintColor: colors.power,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 8,
          backgroundColor: colors.surface,
        },
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={icons[route.name]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Ride" component={HomeScreen} />
      <Tab.Screen name="All Services" component={AllServicesScreen} />
      <Tab.Screen name="Travel" component={TravelScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
