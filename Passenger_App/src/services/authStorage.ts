import { nameInitial } from './profileRules';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { verifiedPhone, nationalPhone } from './verifiedPhone';
import { isValidPhone } from './auth';
import type { Profile } from './userProfile';

const LAST_ACCOUNT_KEY = 'lastAccount';
const LAST_ACCOUNT_PHONE_KEY = 'lastAccountPhone';
const SESSION_TOKEN_KEYS = ['accessToken', 'refreshToken'];

export type LastAccount = {
  name: string;
  maskedPhone: string;
  photo?: string;
  initial: string;
  userId: string;
  phone: string;
};

type LastAccountSnapshot = Omit<LastAccount, 'phone'>;

function isLastAccountSnapshot(value: unknown): value is LastAccountSnapshot {
  if (typeof value !== 'object' || value === null) return false;
  const snapshot = value as Record<string, unknown>;
  return typeof snapshot.name === 'string' &&
    typeof snapshot.maskedPhone === 'string' &&
    typeof snapshot.initial === 'string' &&
    typeof snapshot.userId === 'string' &&
    (snapshot.photo === undefined || typeof snapshot.photo === 'string');
}

function maskPhone(phone: string): string {
  return '+91 ' + phone.slice(0, 2) + '\u2022\u2022\u2022\u2022\u2022' + phone.slice(-3);
}

export async function saveLastAccount(profile: Profile, userId?: string | null): Promise<void> {
  const phone = nationalPhone(profile.phone);
  if (!isValidPhone(phone)) {
    throw new Error('A valid phone number is required to save this account.');
  }

  const name = profile.name.trim();
  let savedUserId = userId?.trim();
  if (!savedUserId) {
    const [existingPhone, existingRaw] = await Promise.all([
      SecureStore.getItemAsync(LAST_ACCOUNT_PHONE_KEY),
      AsyncStorage.getItem(LAST_ACCOUNT_KEY),
    ]);
    if (nationalPhone(existingPhone) === phone && existingRaw) {
      try {
        const existing: unknown = JSON.parse(existingRaw);
        if (isLastAccountSnapshot(existing)) savedUserId = existing.userId;
      } catch {
        savedUserId = undefined;
      }
    }
    savedUserId ??= 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  const snapshot: LastAccountSnapshot = {
    name,
    maskedPhone: maskPhone(phone),
    initial: nameInitial(name),
    userId: savedUserId,
    ...(profile.photo ? { photo: profile.photo } : {}),
  };

  await SecureStore.setItemAsync(LAST_ACCOUNT_PHONE_KEY, verifiedPhone(phone));
  try {
    await AsyncStorage.setItem(LAST_ACCOUNT_KEY, JSON.stringify(snapshot));
  } catch (error) {
    await SecureStore.deleteItemAsync(LAST_ACCOUNT_PHONE_KEY);
    throw error;
  }
}

export async function getLastAccount(): Promise<LastAccount | null> {
  const raw = await AsyncStorage.getItem(LAST_ACCOUNT_KEY);
  if (!raw) return null;

  let snapshot: LastAccountSnapshot;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isLastAccountSnapshot(parsed)) throw new Error('Invalid last-account snapshot.');
    snapshot = parsed;
  } catch (error) {
    console.warn('Could not read the saved account snapshot:', error);
    await clearLastAccount();
    return null;
  }

  const phone = nationalPhone(await SecureStore.getItemAsync(LAST_ACCOUNT_PHONE_KEY));
  if (!phone || !isValidPhone(phone)) {
    await clearLastAccount();
    return null;
  }

  return { ...snapshot, phone };
}

export async function clearLastAccount(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(LAST_ACCOUNT_KEY),
    SecureStore.deleteItemAsync(LAST_ACCOUNT_PHONE_KEY),
  ]);
}

export async function clearStoredSessionTokens(): Promise<void> {
  await Promise.all(SESSION_TOKEN_KEYS.map((key) => SecureStore.deleteItemAsync(key)));
}
