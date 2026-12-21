import { useTranslation } from 'react-i18next';
import keys from './uiTextKeys.json';

const staticKeys: Readonly<Record<string, string>> = keys;

/** Translate app-authored labels only. Never use on passenger messages or addresses. */
export function useUiText() {
  const { t, i18n } = useTranslation();
  return (text: string): string => {
    const lookup = text.trim().replace(/\s+/g, ' ').toLowerCase();
    const key = staticKeys[lookup];
    if (!key || (i18n.resolvedLanguage ?? i18n.language ?? 'en').startsWith('en')) return text;
    return t(key, { defaultValue: text });
  };
}
