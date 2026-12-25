import { sceneBase, ScreenWrapper, tabBarGap, tabBarHeight } from './ScreenWrapper';
import { BlurTargetView, BlurView } from 'expo-blur';
import { createRef, useCallback, useEffect, useState, type ComponentRef, type RefObject } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { pendingRating, claimInvitation } from '../games/rewards';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Alert, Keyboard, Platform, Pressable, Text, View, StyleSheet } from 'react-native';
import { useLanguage } from '../i18n/LanguageProvider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SearchScreen from '../screens/booking/SearchScreen';
import HomeScreen from '../screens/home/HomeScreen';
import TravelScreen from '../screens/travel/TravelScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainTabParamList, RootStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

// A development client can receive newer JS before its native views are rebuilt.
// Keep the white frost layer alone when either Android view is unavailable.
const canBlur = Platform.OS !== 'android' || Boolean(
  globalThis.expo?.getViewConfig?.('ExpoBlur', 'ExpoBlurTargetView') &&
  globalThis.expo?.getViewConfig?.('ExpoBlur', 'ExpoBlurView')
);
const TabBackground = canBlur ? BlurTargetView : View;

const icons: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Ride: ['home-outline', 'home'],
  Travel: ['airplane-outline', 'airplane'],
  Profile: ['person-outline', 'person'],
};

function GlassTabs({ state, navigation, target }: BottomTabBarProps & { target: RefObject<ComponentRef<typeof View> | null> }) {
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
    <View style={[styles.shadow, { bottom: insets.bottom + tabBarGap }]}>
      <View style={styles.glass}>
        {canBlur && (
          <BlurView style={StyleSheet.absoluteFill} tint="light" intensity={38}
            blurMethod="dimezisBlurView" blurTarget={target} />
        )}
        <View style={styles.frost}>
          <View style={styles.row}>
            {state.routes.map((route, index) => {
              const active = state.index === index;
              const color = active ? '#0A5BD6' : '#3F4A5A';
              const label = t(route.name === 'Ride' ? 'Home' : route.name);
              return (
                <Pressable key={route.key} style={[styles.tab, active && styles.highlight]} accessibilityRole="tab"
                  accessibilityLabel={label} accessibilityState={{ selected: active }}
                  onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
                  onPress={() => {
                    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                    if (!event.defaultPrevented && index !== state.index) navigation.navigate(route.name, route.params);
                  }}>
                  {route.name === 'Schedule Ride'
                    ? <MaterialCommunityIcons name={active ? 'calendar-clock' : 'calendar-clock-outline'} size={24} color={color} />
                    : <Ionicons name={icons[route.name][active ? 1 : 0]} size={24} color={color} />}
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color, fontWeight: active ? '700' : '400' }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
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
  const [targets] = useState(() => ({
    Ride: createRef<ComponentRef<typeof View>>(),
    'Schedule Ride': createRef<ComponentRef<typeof View>>(),
    Travel: createRef<ComponentRef<typeof View>>(),
    Profile: createRef<ComponentRef<typeof View>>(),
  }));

  return (
    <Tab.Navigator
      backBehavior="history"
      screenLayout={({ route, children }) => (
        <TabBackground ref={targets[route.name as keyof typeof targets]} style={styles.scene}>
          <ScreenWrapper route={route}>{children}</ScreenWrapper>
        </TabBackground>
      )}
      tabBar={props => (
        <GlassTabs {...props} target={targets[props.state.routes[props.state.index].name as keyof typeof targets]} />
      )}
      screenOptions={{ headerShown: false, sceneStyle: sceneBase, animation: 'none' }}
    >
      <Tab.Screen name="Ride" component={HomeScreen} />
      <Tab.Screen name="Schedule Ride" component={SearchScreen} initialParams={{ later: true }} />
      <Tab.Screen name="Travel" component={TravelScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1 },
  shadow: {
    position: 'absolute', left: 16, right: 16, height: tabBarHeight,
    borderRadius: tabBarHeight / 2, backgroundColor: 'rgba(255,255,255,0.01)',
    shadowColor: '#203959', shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.18, shadowRadius: 16, elevation: 8,
  },
  glass: {
    flex: 1, overflow: 'hidden', borderRadius: tabBarHeight / 2,
    borderWidth: 1, borderColor: '#FFFFFF',
  },
  frost: { flex: 1, padding: 4, backgroundColor: 'rgba(255,255,255,0.70)' },
  row: { flex: 1, flexDirection: 'row' },
  highlight: { borderRadius: 32, backgroundColor: '#DCEBFF' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 12, textAlign: 'center', maxWidth: '100%' },
});
