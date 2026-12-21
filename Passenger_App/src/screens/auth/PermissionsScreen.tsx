import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import PermissionScreen, { showPermissionSettingsAlert } from '../../components/PermissionScreen';
import { PERMISSION_ONBOARDING_KEY } from '../../config/permissions';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Permissions'>;

export default function PermissionsScreen({ navigation }: Props) {
  useAppTheme();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    const checkPermission = async () => {
      try {
        const alreadySeen = await AsyncStorage.getItem(PERMISSION_ONBOARDING_KEY);
        if (alreadySeen === 'true') {
          navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
          return;
        }
        const permission = await Location.getForegroundPermissionsAsync();
        if (permission.granted) {
          navigation.replace('NotificationPermissions');
          return;
        }
      } catch (error) {
        console.warn('Checking location permission failed:', error);
      }
      if (active) setChecking(false);
    };
    void checkPermission();
    return () => { active = false; };
  }, [navigation]);

  const continueToNotifications = () => navigation.replace('NotificationPermissions');

  const onAllow = async () => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted && !permission.canAskAgain) {
        await showPermissionSettingsAlert(
          'Location permission is off',
          'Allow location access in Settings to use your current location as a pickup point.'
        );
      }
    } catch (error) {
      console.warn('Requesting location permission failed:', error);
    }
    continueToNotifications();
  };

  if (checking) {
    return (
      <View style={styles().checking}>
        <ActivityIndicator color={colors.power} />
      </View>
    );
  }

  return (
    <PermissionScreen
      kind="location"
      title="Allow location access"
      body="YellaRide uses your location to find your pickup point and nearby drivers. You can also choose a pickup point on the map yourself."
      onAllow={onAllow}
      onSkip={continueToNotifications}
      onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
    />
  );
}

const styles = themedStyles(() => StyleSheet.create({
  checking: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}));
