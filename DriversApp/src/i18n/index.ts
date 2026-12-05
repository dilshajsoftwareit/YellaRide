import i18n, { changeLanguage, use as i18nUse } from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';

import en from './en.json';
import hi from './hi.json';
import te from './te.json';
import { AppLanguage } from '../types';

const SUPPORTED_LANGUAGES: readonly AppLanguage[] = ['en', 'te', 'hi'];

function detectInitialLanguage(): AppLanguage {
  try {
    const locales = Localization.getLocales();
    const code = locales[0]?.languageCode;
    if (code && SUPPORTED_LANGUAGES.includes(code as AppLanguage)) {
      return code as AppLanguage;
    }
  } catch {
    // Fallback cleanly in non-native environments
  }
  return 'en';
}

if (!i18n.isInitialized) {
  void i18nUse(initReactI18next).init({
    resources: {
      en: { translation: en },
      te: { translation: te },
      hi: { translation: hi },
    },
    lng: detectInitialLanguage(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });
}

export async function changeAppLanguage(language: AppLanguage): Promise<void> {
  await changeLanguage(language);
}

export { i18n };
