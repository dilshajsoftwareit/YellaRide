import {
  LocalizedText as Text
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export default function SplashScreen({ navigation }: Props) {
  useAppTheme();
  useEffect(() => {
    const timer = setTimeout(async () => {
      const user = await AsyncStorage.getItem('userPhone');
      const done = await AsyncStorage.getItem('onboardingDone');
      if (user) navigation.replace('Main');
      else navigation.replace(done === 'true' ? 'Login' : 'Language');
    }, 1500);
    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <View style={styles().container}>
      <Text style={styles().logo}>YellaRide</Text>
      <Text style={styles().tagline}>Safe rides. Fair fares.</Text>
      <ActivityIndicator color={colors.white} style={styles().loader} />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' },
  logo: { fontSize: 42, fontWeight: '800', color: colors.white },
  tagline: { fontSize: 16, color: colors.powerLight, marginTop: 8 },
  loader: { position: 'absolute', bottom: 60 },
}));