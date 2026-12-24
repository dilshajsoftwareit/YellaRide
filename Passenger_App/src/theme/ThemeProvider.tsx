import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyColorScheme, getProfileTheme } from './colors';

export type ThemePreference = 'auto' | 'light' | 'dark';
const LEGACY_STORAGE_KEY = 'appThemePreference';
const preferenceKey = (phone: string) => `userThemePreference:${phone}`;
type ThemeContextValue = {
  preference: ThemePreference;
  setPreference: (value: ThemePreference) => Promise<void>;
  activateUser: (phone: string) => Promise<void>;
  clearUser: () => void;
  userPhone: string | null;
  profileTheme: ReturnType<typeof getProfileTheme>;
  waves: boolean;
  wallpaper: 'Male' | 'Female' | null;
  setPreviewGender: (value: string | null) => void;
  setSavedGender: (gender: string) => void;
  ready: boolean;
  dark: boolean;
};
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('auto');
  const [userPhone, setUserPhone] = useState<string | null>(null);
  // loginAs restores userGender from the active account's local profile snapshot.
  const [gender, setSavedGender] = useState('');
  const [previewGender, setPreviewGender] = useState<string | null>(null);
  const profileTheme = getProfileTheme(userPhone ? gender : null);
  const selection = previewGender ?? (userPhone ? gender : '');
  const wallpaper: ThemeContextValue['wallpaper'] =
    selection === 'Male' || selection === 'Female' ? selection : null;
  const waves = wallpaper !== null;
  const [ready, setReady] = useState(false);
  const dark = userPhone && preference !== 'auto'
    ? preference === 'dark'
    : systemScheme === 'dark';

  useEffect(() => {
    Promise.all([AsyncStorage.getItem('userPhone'), AsyncStorage.getItem(LEGACY_STORAGE_KEY)]).then(async ([phone, legacy]) => {
      if (phone) {
        let saved = await AsyncStorage.getItem(preferenceKey(phone));
        if (!saved && isThemePreference(legacy)) {
          saved = legacy;
          await AsyncStorage.setItem(preferenceKey(phone), legacy);
          await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
        }
        setSavedGender((await AsyncStorage.getItem('userGender')) ?? '');
        setUserPhone(phone);
        if (isThemePreference(saved)) setPreferenceState(saved);
      }
      setReady(true);
    }).catch(() => setReady(true));
  }, []);

  applyColorScheme(dark ? 'dark' : 'light');

  const activateUser = useCallback(async (phone: string) => {
    let saved = await AsyncStorage.getItem(preferenceKey(phone));
    if (!saved) {
      const legacy = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
      if (isThemePreference(legacy)) {
        saved = legacy;
        await AsyncStorage.setItem(preferenceKey(phone), legacy);
        await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }
    setSavedGender((await AsyncStorage.getItem('userGender')) ?? '');
    setUserPhone(phone);
    setPreferenceState(isThemePreference(saved) ? saved : 'auto');
  }, []);

  const clearUser = useCallback(() => {
    setSavedGender('');
    setPreviewGender(null);
    setUserPhone(null);
    setPreferenceState('auto');
  }, []);

  const setPreference = useCallback(async (value: ThemePreference) => {
    if (!userPhone) return;
    setPreferenceState(value);
    await AsyncStorage.setItem(preferenceKey(userPhone), value);
  }, [userPhone]);
  const value = useMemo(() => ({ profileTheme, wallpaper, setPreviewGender, waves, setSavedGender, preference, setPreference, activateUser, clearUser, userPhone, ready, dark }), [profileTheme, wallpaper, waves, preference, setPreference, activateUser, clearUser, userPhone, ready, dark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'auto' || value === 'light' || value === 'dark';
}

export function useAppTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useAppTheme must be used inside ThemeProvider');
  return value;
}
