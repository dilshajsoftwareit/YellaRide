export const colors: {
  power: string; powerDark: string; powerLight: string; white: string; surface: string; ink: string; muted: string;
  success: string; danger: string; background: string; border: string; divider: string; section: string; scheme: 'light' | 'dark';
  successSurface: string; dangerSurface: string; warningSurface: string; disabledSurface: string; subtleSurface: string;
} = {
  power: '#0057FF',
  powerDark: '#0B2E8A',
  powerLight: '#EAF1FF',
  white: '#FFFFFF',
  surface: '#FFFFFF',
  ink: '#0F1B33',
  muted: '#5F6B7A',
  success: '#2E9E5B',
  danger: '#D93025',
  background: '#F4F7FD',
  border: '#D8E2F5',
  divider: '#EEF2FA',
  section: '#1F4E8C',
  scheme: 'light',
  successSurface: '#E8F6EE', dangerSurface: '#FDECEA', warningSurface: '#FFF6DD', disabledSurface: '#A9C3FF',
  subtleSurface: '#F4F7FD',
};

export function applyColorScheme(scheme: 'light' | 'dark') {
  const dark = scheme === 'dark';
  Object.assign(colors, {
    scheme,
    white: '#FFFFFF',
    surface: dark ? '#151B26' : '#FFFFFF',
    ink: dark ? '#F3F6FC' : '#0F1B33',
    muted: dark ? '#AAB5C5' : '#5F6B7A',
    power: dark ? '#78A7FF' : '#0057FF',
    powerDark: dark ? '#AFC8FF' : '#0B2E8A',
    powerLight: dark ? '#253652' : '#EAF1FF',
    background: dark ? '#0D121B' : '#F4F7FD',
    border: dark ? '#354154' : '#D8E2F5',
    divider: dark ? '#293243' : '#EEF2FA',
    section: dark ? '#AFC8FF' : '#1F4E8C',
    successSurface: dark ? '#183326' : '#E8F6EE',
    dangerSurface: dark ? '#3A2224' : '#FDECEA',
    warningSurface: dark ? '#3A321C' : '#FFF6DD',
    disabledSurface: dark ? '#354766' : '#A9C3FF',
    subtleSurface: dark ? '#202A39' : '#F4F7FD',
  });
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { card: 16, button: 12 };
