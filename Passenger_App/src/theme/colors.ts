import { genderOptions } from '../services/profileRules';

// Brand colours stay independent of the selected wallpaper.
const brand = {
  primary: '#0057FF', primaryGradient: ['#0057FF', '#4D8DFF'],
  deep: '#0B2E8A', night: '#78A7FF', nightSoft: '#253652', nightDisabled: '#354766',
} as const;

const neutral = {
  background: null, backgroundTop: '#FFFFFF', backgroundEnd: '#FFFFFF',
  softAccent: '#F1F2F4', buttonFill: '#E1E3E7', wash: '#F7F7F8',
  tiles: ['#F2F2F2','#DFDFDF','#C4C4C4','#AFAFAF','#989898','#666666','#444444','#262626'],
};
const themes = {
  Female: {
    background: 'bg_female.jpeg', backgroundTop: '#FED9EA', backgroundEnd: '#FED7EA',
    softAccent: '#FCE0EE', buttonFill: '#FBCFE3', wash: '#FEF1F8',
    tiles: ['#FEF1F8','#FBCFE3','#FBB6D6','#F78ABC','#EA599A','#B32967','#90184E','#650D35'],
  },
  Male: {
    background: 'bg_male.jpeg', backgroundTop: '#BAE5F8', backgroundEnd: '#B5E4F6',
    softAccent: '#C6EAFA', buttonFill: '#B3E2F9', wash: '#E5F6FD',
    tiles: ['#E3F5FD','#B3E2F9','#8AD5F5','#63C4F0','#37B3E8','#0675AA','#0369A1','#034975'],
  },
  'Prefer not to say': {
    background: 'bg_other.jpeg', backgroundTop: '#DCDFF2', backgroundEnd: '#D8DDF0',
    softAccent: '#E2E5F4', buttonFill: '#D3D7EF', wash: '#F0F3FC',
    tiles: ['#F0F3FC','#D3D7EF','#BCC0E8','#A59DDC','#8574CE','#6350A8','#493483','#31215C'],
  },
} as const;

export const colors: typeof brand & { primarySoft: string; primaryDisabled: string; wave: string; wash: string } & {
  mapBlue: string; power: string; powerDark: string; powerLight: string; white: string; surface: string; ink: string; muted: string;
  success: string; danger: string; background: string; border: string; divider: string; section: string; scheme: 'light' | 'dark';
  successSurface: string; dangerSurface: string; warningSurface: string; disabledSurface: string; subtleSurface: string;
  accent: string; lightBlueSurface: string; warmYellowSurface: string; lavenderSurface: string; mintSurface: string;
} = {
  ...brand, primarySoft: neutral.softAccent, primaryDisabled: neutral.buttonFill, wave: neutral.softAccent, wash: neutral.wash,
  mapBlue: brand.primary,
  power: brand.primary,
  powerDark: '#0B2E8A',
  powerLight: neutral.softAccent,
  white: '#FFFFFF',
  surface: '#FFFFFF',
  ink: '#0F1A3A',
  muted: '#6B7280',
  success: '#16A34A',
  danger: '#DC2626',
  background: '#FFFFFF',
  border: '#D5DCEB',
  divider: '#EEF2FA',
  section: '#1F4E8C',
  scheme: 'light',
  successSurface: '#E8F6EE', dangerSurface: '#FDECEA', warningSurface: '#FFF6DD', disabledSurface: neutral.buttonFill,
  subtleSurface: '#F4F7FD',
  accent: '#FFC107',
  lightBlueSurface: neutral.softAccent,
  warmYellowSurface: '#FFF3D6',
  lavenderSurface: '#EDE4FF',
  mintSurface: '#DFF7E8',
};

const profileBase = {
  rewardGold: '#D99A0B',
  navy: '#0B1B3A',
  muted: '#5F6B7A',
} as const;

export const notificationGiftColor = '#D89400';
export type NotificationPalette = ReturnType<typeof getProfileTheme>['notifications'];

export function getProfileTheme(savedGender?: string | null) {
  const wallpaper = genderOptions.find(option => option === savedGender) ?? null;
  const tokens = wallpaper ? themes[wallpaper] : neutral;
  const { softAccent, buttonFill, wash } = tokens;
  return {
    ...profileBase, ...tokens, wallpaper, fill: buttonFill, soft: softAccent, accent: brand.primary,
    search: wash, border: softAccent,
    bannerStart: tokens.tiles[7], bannerEnd: tokens.tiles[6],
    reward: { header: buttonFill, completed: brand.primary, pending: wash, border: softAccent },
    notifications: {
      selected: brand.primary, accent: brand.primary, badge: softAccent,
      unread: wash, border: softAccent, iconCircle: softAccent,
    },
  };
}

export function applyColorScheme(scheme: 'light' | 'dark', theme = getProfileTheme()) {
  const dark = scheme === 'dark';
  const palette = { ...brand, primarySoft: theme.softAccent, primaryDisabled: theme.buttonFill,
    wave: theme.softAccent, wash: theme.wash };
  Object.assign(colors, palette, {
    lightBlueSurface: palette.primarySoft,
    scheme,
    mapBlue: dark ? brand.night : brand.primary,
    white: '#FFFFFF',
    surface: dark ? '#151B26' : '#FFFFFF',
    ink: dark ? '#F3F6FC' : '#0F1B33',
    muted: dark ? '#AAB5C5' : '#5F6B7A',
    power: dark ? palette.night : palette.primary,
    powerDark: dark ? palette.night : palette.deep,
    powerLight: palette.primarySoft,
    background: dark ? '#0D121B' : palette.wash,
    border: dark ? '#354154' : '#D8E2F5',
    divider: dark ? '#293243' : '#EEF2FA',
    section: dark ? palette.night : palette.deep,
    successSurface: dark ? '#183326' : '#E8F6EE',
    dangerSurface: dark ? '#3A2224' : '#FDECEA',
    warningSurface: dark ? '#3A321C' : '#FFF6DD',
    disabledSurface: palette.primaryDisabled,
    subtleSurface: dark ? '#202A39' : palette.wash,
  });
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = {
  card: 16,
  cardLarge: 20,
  button: 14,
  largeButton: 16,
  largeCard: 24,
  pill: 999,
};

export const typography = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const, color: '#0F1A3A' },
  section: { fontSize: 18, lineHeight: 24, fontWeight: '800' as const, color: '#0F1A3A' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' as const, color: '#6B7280' },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '700' as const, color: '#0F1A3A' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const, color: '#6B7280' },
};

export const shadows = {
  floating: {
    shadowColor: '#0F1A3A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
};
