import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import PermissionScreen, { showPermissionSettingsAlert } from '../../components/PermissionScreen';
import { PERMISSION_ONBOARDING_KEY } from '../../config/permissions';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { localizedAlert } from '../../i18n/Localized';

type Props = NativeStackScreenProps<RootStackParamList, 'NotificationPermissions'>;

const CHANNEL_ID = 'reminders';

export default function NotificationPermissionsScreen({ navigation }: Props) {
  useAppTheme();
  const [checking, setChecking] = useState(true);

  const goHome = useCallback(async () => {
    try {
      await AsyncStorage.setItem(PERMISSION_ONBOARDING_KEY, 'true');
    } catch (error) {
      console.warn('Saving permission onboarding state failed:', error);
      localizedAlert('Could not save preferences', 'Permission setup may be shown again the next time you open the app.');
    }
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  }, [navigation]);

  useEffect(() => {
    let active = true;
    const checkPermission = async () => {
      try {
        const alreadySeen = await AsyncStorage.getItem(PERMISSION_ONBOARDING_KEY);
        if (alreadySeen === 'true') {
          navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
          return;
        }
        const permission = await Notifications.getPermissionsAsync();
        if (permission.granted) {
          await goHome();
          return;
        }
      } catch (error) {
        console.warn('Checking notification permission failed:', error);
      }
      if (active) setChecking(false);
    };
    void checkPermission();
    return () => { active = false; };
  }, [goHome, navigation]);

  const onAllow = async () => {
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Ride reminders',
          importance: AndroidImportance.HIGH,
        });
      }
      const current = await Notifications.getPermissionsAsync();
      const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
      if (!permission.granted && !permission.canAskAgain) {
        await showPermissionSettingsAlert(
          'Notification permission is off',
          'Allow notifications in Settings to receive ride updates and scheduled pickup reminders.'
        );
      }
    } catch (error) {
      console.warn('Requesting notification permission failed:', error);
      localizedAlert('Notifications unavailable', 'Could not request notification permission. You can continue using YellaRide.');
    }
    await goHome();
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
      kind="notifications"
      title="Enable notifications"
      body="We'll remind you before your scheduled pickups and keep you updated about your ride."
      onAllow={onAllow}
      onSkip={goHome}
      onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
    />
  );
}

const styles = themedStyles(() => StyleSheet.create({
  checking: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}));
