import AsyncStorage from '@react-native-async-storage/async-storage';
import { activeStopTrip } from './stopWaiting';
import { resumePermissions } from './permissionOnboarding';
import { migrateSessionData } from './storageService';

export async function restoreStartup() {
  await migrateSessionData();
  const user = await AsyncStorage.getItem('userPhone');
  if (!user) {
    const done = await AsyncStorage.getItem('onboardingDone');
    return { name: done === 'true' ? 'Login' : 'Intro' } as const;
  }
  if (!await AsyncStorage.getItem('userName')) return { name: 'ProfileSetup' } as const;
  const trip = await activeStopTrip().catch(error => {
    console.warn('Could not restore stop tracking', error);
    return null;
  });
  if (trip) return { name: 'LiveTracking', trip } as const;
  return { name: await resumePermissions(user) } as const;
}
