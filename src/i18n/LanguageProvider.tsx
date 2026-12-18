import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { translate, type LanguageCode } from './catalog';

type LanguageContextValue = { language: LanguageCode; setLanguage: (language: LanguageCode) => Promise<void>; t: (text: string) => string; ready: boolean };
const LanguageContext = createContext<LanguageContextValue | null>(null);
const LANGUAGE_KEY = 'language';
let activeLanguage: LanguageCode = 'en';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_KEY).then((saved) => {
      if (isLanguageCode(saved)) {
        activeLanguage = saved;
        setLanguageState(saved);
      } else {
        const deviceLanguage = getLocales().find((locale) => isLanguageCode(locale.languageCode))?.languageCode;
        const initial = isLanguageCode(deviceLanguage) ? deviceLanguage : 'en';
        activeLanguage = initial;
        setLanguageState(initial);
      }
      setReady(true);
    }).catch(() => {
      const deviceLanguage = getLocales().find((locale) => isLanguageCode(locale.languageCode))?.languageCode;
      const initial = isLanguageCode(deviceLanguage) ? deviceLanguage : 'en';
      activeLanguage = initial;
      setLanguageState(initial);
      setReady(true);
    });
  }, []);

  const setLanguage = useCallback(async (next: LanguageCode) => {
    activeLanguage = next;
    setLanguageState(next);
    try {
      await AsyncStorage.setItem(LANGUAGE_KEY, next);
    } catch {
      // Keep the in-memory selection active if storage is temporarily unavailable.
    }
  }, []);
  const t = useCallback((text: string) => translate(language, text), [language]);
  const value = useMemo(() => ({ language, setLanguage, t, ready }), [language, setLanguage, t, ready]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}

export function getCurrentLanguage() {
  return activeLanguage;
}

export function translateCurrent(text: string) {
  return translate(activeLanguage, text);
}

function isLanguageCode(value: string | null | undefined): value is LanguageCode {
  return value === 'en' || value === 'te' || value === 'hi';
}
