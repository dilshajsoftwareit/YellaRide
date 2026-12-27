import { colors } from '../theme/colors';
import { useAppTheme } from '../theme/ThemeProvider';
import { sceneBase, ScreenWrapper, tabBarGap, tabBarHeight } from './ScreenWrapper';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import { pendingRating, pendingInvitation, startAttempt, type RideReward } from '../games/rewards';
import { useHasActiveTrip } from '../games/TripGameLayout';
import RideGamePopup from '../components/RideGamePopup';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Animated, Keyboard, Pressable, Text, View, StyleSheet } from 'react-native';
import { useLanguage } from '../i18n/LanguageProvider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SearchScreen from '../screens/booking/SearchScreen';
import HomeScreen from '../screens/home/HomeScreen';
import TravelScreen from '../screens/travel/TravelScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainTabParamList, RootStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const icons: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Ride: ['home-outline', 'home'],
  Travel: ['airplane-outline', 'airplane'],
  Profile: ['person-outline', 'person'],
};

function TabPill({ active, color }: { active: boolean; color: string }) {
  const [opacity] = useState(() => new Animated.Value(active ? 1 : 0));
  useEffect(() => {
    const fade = Animated.timing(opacity, {
      toValue: active ? 1 : 0, duration: 200, useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [active, opacity]);

  return <Animated.View pointerEvents="none" style={[styles.pill, { backgroundColor: color, opacity }]} />;
}

function FloatingTabs({ state, navigation }: BottomTabBarProps) {
  const { profileTheme } = useAppTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardOpen) return null;
  return (
    <View style={[styles.bar, { bottom: insets.bottom + tabBarGap }]}>
      {state.routes.map((route, index) => {
        const active = state.index === index;
        const color = active ? colors.primary : '#475569';
        const label = t(route.name === 'Ride' ? 'Home' : route.name);
        return (
          <Pressable key={route.key} style={styles.tab} accessibilityRole="tab"
            accessibilityLabel={label} accessibilityState={{ selected: active }}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!event.defaultPrevented && index !== state.index) navigation.navigate(route.name, route.params);
            }}>
            <TabPill active={active} color={profileTheme.softAccent} />
            {route.name === 'Schedule Ride'
              ? <MaterialCommunityIcons name={active ? 'calendar-clock' : 'calendar-clock-outline'} size={24} color={color} />
              : <Ionicons name={icons[route.name][active ? 1 : 0]} size={24} color={color} />}
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color }]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const puzzle = 'yellaride-logo-puzzle-18';

// Scope invitations to the focused Home tab, including when returning from the stack.
function RideTab() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const focused = useIsFocused();
  const onTrip = useHasActiveTrip();
  const [invite, setInvite] = useState<RideReward>();

  useFocusEffect(useCallback(() => {
    if (onTrip) return;
    let active = true;
    async function resumeRide() {
      const pending = await pendingRating();
      if (!active || !navigation.isFocused()) return;
      if (pending) {
        navigation.navigate('Rating', pending);
        return;
      }
      const reward = await pendingInvitation();
      if (active && navigation.isFocused()) setInvite(reward);
    }
    void resumeRide().catch(console.warn);
    return () => { active = false; setInvite(undefined); };
  }, [navigation, onTrip]));

  async function close(play: boolean) {
    setInvite(undefined);
    if (!play || !invite || !navigation.isFocused()) return;
    // A different earned game remains available in the library.
    const attempt = invite.game === puzzle && invite.expires > Date.now()
      ? await startAttempt(invite.ride, puzzle).catch(() => undefined)
      : undefined;
    if (navigation.isFocused()) navigation.navigate('YellaGame', { gameId: puzzle, attempt });
  }

  return (
    <>
      <HomeScreen />
      {focused && !onTrip && invite && (
        <RideGamePopup key={invite.ride} rideId={invite.ride} onClose={close} />
      )}
    </>
  );
}

export default function MainTabs() {
  return (
    <Tab.Navigator
      backBehavior="history"
      screenLayout={({ route, children }) => <ScreenWrapper route={route}>{children}</ScreenWrapper>}
      tabBar={props => <FloatingTabs {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: sceneBase, animation: 'none' }}
    >
      <Tab.Screen name="Ride" component={RideTab} />
      <Tab.Screen name="Schedule Ride" component={SearchScreen} initialParams={{ later: true }} />
      <Tab.Screen name="Travel" component={TravelScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 16, right: 16, height: tabBarHeight,
    flexDirection: 'row', padding: 6, borderRadius: 999, backgroundColor: '#FFFFFF',
    shadowColor: '#203959', shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.18, shadowRadius: 16, elevation: 8,
  },
  tab: {
    flex: 1, minWidth: 0, paddingHorizontal: 5, borderRadius: 999, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', gap: 2,
  },
  pill: { ...StyleSheet.absoluteFill, borderRadius: 999 },
  label: { fontSize: 12, fontWeight: '500', textAlign: 'center', width: '100%', height: 16, textAlignVertical: 'center' },
});
