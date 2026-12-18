import { useEffect, useState } from 'react';

const ADMIN_SETTINGS_KEY = 'yellaride_admin_settings_v1';

const THEME_KEYS = {
  admin: 'yellaride_theme_admin',
  operations: 'yellaride_theme_operations',
  support: 'yellaride_theme_support'
};

const LANG_KEYS = {
  admin: 'yellaride_lang_admin',
  operations: 'yellaride_lang_operations',
  support: 'yellaride_lang_support'
};

export function normalizeLangCode(value) {
  const v = String(value || '').toLowerCase();
  if (v === 'te' || v.includes('telugu') || v.includes('తెలుగు')) return 'te';
  if (v === 'hi' || v.includes('hindi') || v.includes('हिन्दी')) return 'hi';
  return 'en';
}

export function langLabelFromCode(code) {
  if (code === 'te') return 'Telugu';
  if (code === 'hi') return 'Hindi';
  return 'English (India)';
}

function readAdminSettings() {
  try {
    return JSON.parse(localStorage.getItem(ADMIN_SETTINGS_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function getWorkspaceThemePref(workspace = 'admin') {
  try {
    if (workspace === 'admin') {
      const settings = readAdminSettings();
      if (['light', 'dark', 'system'].includes(settings.theme)) return settings.theme;
    }
    const stored = localStorage.getItem(THEME_KEYS[workspace] || THEME_KEYS.admin);
    return ['light', 'dark', 'system'].includes(stored) ? stored : 'light';
  } catch {
    return 'light';
  }
}

export function setWorkspaceThemePref(workspace, pref) {
  const clean = ['light', 'dark', 'system'].includes(pref) ? pref : 'light';
  try {
    localStorage.setItem(THEME_KEYS[workspace] || THEME_KEYS.admin, clean);
    if (workspace === 'admin') {
      const current = readAdminSettings();
      localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify({ ...current, theme: clean }));
    }
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event('yellaride-prefs-changed'));
  window.dispatchEvent(new Event('yellaride-settings-changed'));
}

export function getWorkspaceLang(workspace = 'admin') {
  try {
    if (workspace === 'admin') {
      const settings = readAdminSettings();
      if (settings.language) return normalizeLangCode(settings.language);
    }
    const stored = localStorage.getItem(LANG_KEYS[workspace] || LANG_KEYS.admin);
    return normalizeLangCode(stored);
  } catch {
    return 'en';
  }
}

export function setWorkspaceLang(workspace, lang) {
  const code = normalizeLangCode(lang);
  try {
    localStorage.setItem(LANG_KEYS[workspace] || LANG_KEYS.admin, code);
    if (workspace === 'admin') {
      const current = readAdminSettings();
      localStorage.setItem(
        ADMIN_SETTINGS_KEY,
        JSON.stringify({ ...current, language: langLabelFromCode(code) })
      );
    }
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event('yellaride-prefs-changed'));
  window.dispatchEvent(new Event('yellaride-settings-changed'));
}

function getSystemDark() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function useWorkspaceTheme(workspace = 'admin') {
  const [preference, setPrefState] = useState(() => getWorkspaceThemePref(workspace));
  const [systemDark, setSystemDark] = useState(getSystemDark);

  useEffect(() => {
    const sync = () => setPrefState(getWorkspaceThemePref(workspace));
    window.addEventListener('yellaride-prefs-changed', sync);
    window.addEventListener('yellaride-settings-changed', sync);
    window.addEventListener('storage', sync);

    const media = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;
    const onMedia = e => setSystemDark(e.matches);
    media?.addEventListener?.('change', onMedia);

    return () => {
      window.removeEventListener('yellaride-prefs-changed', sync);
      window.removeEventListener('yellaride-settings-changed', sync);
      window.removeEventListener('storage', sync);
      media?.removeEventListener?.('change', onMedia);
    };
  }, [workspace]);

  const resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  const setPreference = next => {
    setWorkspaceThemePref(workspace, next);
    setPrefState(next);
  };

  return { preference, resolved, setPreference };
}

export function useWorkspaceLanguage(workspace = 'admin') {
  const [lang, setLangState] = useState(() => getWorkspaceLang(workspace));

  useEffect(() => {
    const sync = () => setLangState(getWorkspaceLang(workspace));
    window.addEventListener('yellaride-prefs-changed', sync);
    window.addEventListener('yellaride-settings-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('yellaride-prefs-changed', sync);
      window.removeEventListener('yellaride-settings-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, [workspace]);

  const setLanguage = next => {
    const code = normalizeLangCode(next);
    setWorkspaceLang(workspace, code);
    setLangState(code);
  };

  return { lang, setLanguage };
}
