import {
  LocalizedText as Text
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { Animated, View, StyleSheet, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

// How long the splash stays on screen (milliseconds). 7500 = 7.5 seconds.
const SPLASH_MS = 7500;

// Short welcome lines shown one after another under the tagline
// (kept different from the Intro slides on purpose)
const LINES = [
  'Welcome to YellaRide',
  'Your city. Your ride.',
  'Getting you moving, one trip at a time.',
  'Almost ready. Let\u2019s go!',
];

export default function SplashScreen({ navigation }: Props) {
  useAppTheme();
  const [lineIndex, setLineIndex] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timer = setTimeout(async () => {
      const user = await AsyncStorage.getItem('userPhone');
      const done = await AsyncStorage.getItem('onboardingDone');
      if (user) navigation.replace('Main');
      else navigation.replace(done === 'true' ? 'Login' : 'Language');
    }, SPLASH_MS);
    return () => clearTimeout(timer);
  }, [navigation]);

  // Change the line evenly over the splash time
  useEffect(() => {
    const every = Math.floor(SPLASH_MS / LINES.length);
    const interval = setInterval(() => {
      setLineIndex((i) => Math.min(i + 1, LINES.length - 1));
    }, every);
    return () => clearInterval(interval);
  }, []);

  // Fade each line in
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, [lineIndex, fade]);

  return (
    <View style={styles().container}>
      <Text style={styles().logo}>YellaRide</Text>
      <Text style={styles().tagline}>Safe rides. Fair fares.</Text>
      <Animated.View style={{ opacity: fade }}>
        <Text style={styles().line}>{LINES[lineIndex]}</Text>
      </Animated.View>
      <ActivityIndicator color={colors.white} style={styles().loader} />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  logo: { fontSize: 42, fontWeight: '800', color: colors.white },
  tagline: { fontSize: 16, color: colors.powerLight, marginTop: 8 },
  line: { fontSize: 14, color: colors.powerLight, marginTop: 28, textAlign: 'center', opacity: 0.9 },
  loader: { position: 'absolute', bottom: 60 },
}));