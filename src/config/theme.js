// src/config/theme.js
// Appearance setting: System, Light or Dark. Saved on this device.
// main.jsx calls applyTheme() and watchSystemTheme() when the app starts.

const THEME_KEY = 'yellaride_theme';

export const THEME_OPTIONS = ['system', 'light', 'dark'];

export function getThemePref() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (THEME_OPTIONS.includes(saved)) return saved;
  } catch {
    // storage blocked, use the default
  }
  return 'system';
}

function systemPrefersDark() {
  return typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
}

// Sets data-theme="light" or "dark" on the <html> element
export function applyTheme(pref = getThemePref()) {
  const resolved = pref === 'system' ? (systemPrefersDark() ? 'dark' : 'light') : pref;
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.style.colorScheme = resolved;
}

// Used by the Appearance card in Admin Settings
export function setThemePref(pref) {
  if (!THEME_OPTIONS.includes(pref)) return;
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    // ignore, the theme still applies for this visit
  }
  applyTheme(pref);
}

// Follows the computer's setting while the choice is "system". Returns a stop function.
export function watchSystemTheme() {
  if (!window.matchMedia) return () => {};
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (getThemePref() === 'system') applyTheme('system');
  };
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}