import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { PERMISSION_ONBOARDING_KEY } from '../config/permissions';
import { askNotificationPermission } from './reminders';

type Step = 'Permissions' | 'NotificationPermissions';
type Destination = Step | 'Main';
const key = (account: string) => PERMISSION_ONBOARDING_KEY + ':' + account;
const needsPrompt = () => Platform.OS !== 'android' || Number(Platform.Version) >= 33;

// Stage the first step before the profile becomes visible to startup. Startup
// always requires a saved profile before consulting this marker.
export function beginPermissions(account: string) {
  return AsyncStorage.setItem(key(account), 'Permissions');
}

async function granted(read: () => Promise<{ granted: boolean }>) {
  try {
    return (await read()).granted;
  } catch (error) {
    console.warn('Permission check failed', error);
    return false;
  }
}

async function resolveStep(account: string, step: Destination): Promise<Destination> {
  if (step === 'Permissions' && await granted(Location.getForegroundPermissionsAsync)) {
    step = 'NotificationPermissions';
  }
  if (step === 'NotificationPermissions' &&
      (!needsPrompt() || await granted(Notifications.getPermissionsAsync))) {
    step = 'Main';
  }
  await AsyncStorage.setItem(key(account), step).catch(error =>
    console.warn('Could not store permission progress', error));
  return step;
}

export async function resumePermissions(account: string): Promise<Destination> {
  const step = await AsyncStorage.getItem(key(account)).catch(error => {
    console.warn('Could not read permission progress', error);
    return null;
  });
  // Existing profiles created before step tracking have no pending onboarding.
  if (step !== 'Permissions' && step !== 'NotificationPermissions') return 'Main';
  return resolveStep(account, step);
}

export async function finishPermission(step: Step, allow: boolean): Promise<Destination> {
  const account = await AsyncStorage.getItem('userPhone');
  if (!account) throw new Error('No active account');
  if (allow) {
    try {
      if (step === 'Permissions') await Location.requestForegroundPermissionsAsync();
      else if (needsPrompt()) await askNotificationPermission();
    } catch (error) {
      console.warn('Permission request failed', error);
    }
  }
  return resolveStep(account, step === 'Permissions' ? 'NotificationPermissions' : 'Main');
}
