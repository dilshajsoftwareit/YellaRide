import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBackendUserId, getIdentity, getProfile, PROFILE_KEYS } from './userProfile';
import { clearLastAccount, clearStoredSessionTokens, saveLastAccount } from './authStorage';
import { isValidPhone } from './auth';
import { syncReminders } from './reminders';

export async function clearUserData() {
  const id = (await getIdentity())?.value;
  if (!id) throw new Error('No active account');
  await syncReminders([]);
  const keys = await AsyncStorage.getAllKeys();
  const links = await AsyncStorage.multiGet(keys.filter(k => k.startsWith('contactLink:')));
  await AsyncStorage.multiRemove([
    ...PROFILE_KEYS,
    ...keys.filter(k => k.endsWith(':' + id) || k.startsWith('chat:' + id + ':')),
    ...links.filter(([, owner]) => owner === id).map(([key]) => key),
  ]);
}

export async function logoutCurrentAccount(): Promise<boolean> {
  const identity = await getIdentity();
  const profile = await getProfile();
  const accountId = identity?.value;
  const phone = profile.phone.replace(/\D/g, '');
  const canResume = !!accountId && isValidPhone(phone);

  if (canResume) {
    await saveLastAccount(profile, await getBackendUserId(accountId));
  } else {
    await clearLastAccount();
  }

  if (accountId) {
    await syncReminders([]);

  }

  await clearStoredSessionTokens();
  await AsyncStorage.multiRemove(PROFILE_KEYS);
  return canResume;
}
