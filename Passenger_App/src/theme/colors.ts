export const colors: {
  power: string; powerDark: string; powerLight: string; white: string; surface: string; ink: string; muted: string;
  success: string; danger: string; background: string; border: string; divider: string; section: string; scheme: 'light' | 'dark';
  successSurface: string; dangerSurface: string; warningSurface: string; disabledSurface: string; subtleSurface: string;
  accent: string; lightBlueSurface: string; warmYellowSurface: string; lavenderSurface: string; mintSurface: string;
} = {
  power: '#0050C8',
  powerDark: '#0B2E8A',
  powerLight: '#EAF1FD',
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
  successSurface: '#E8F6EE', dangerSurface: '#FDECEA', warningSurface: '#FFF6DD', disabledSurface: '#A9C3FF',
  subtleSurface: '#F4F7FD',
  accent: '#FFC107',
  lightBlueSurface: '#EAF1FD',
  warmYellowSurface: '#FFF3D6',
  lavenderSurface: '#EDE4FF',
  mintSurface: '#DFF7E8',
};

const profileBase = {
  rewardGold: '#D99A0B',
  navy: '#0B1B3A',
  muted: '#5F6B7A',
  border: '#D8E2F5',
  search: '#F4F7FD',
} as const;

const profileThemes = {
  pink: { ...profileBase, wallpaper: 'Female', fill: '#FBC4DA', soft: '#FFE8F1', accent: '#A8195B',
    reward: { header: '#F58CB8', completed: '#D6246E', pending: '#FFEAF3', border: '#F6CFE0' },
    notifications: {
      selected: '#D6246E', accent: '#D6246E', badge: '#FFE3EF',
      unread: '#FFEAF3', border: '#F6CFE0', iconCircle: '#FFD9E9',
    },
    tiles: ['#FFE8F1', '#FBC4DA', '#F9A5C6', '#F187B3', '#E86A9E', '#C42F70', '#A8195B', '#77103F'],
  },
  blue: { ...profileBase, wallpaper: 'Male', fill: '#B3E3F8', soft: '#E3F5FD', accent: '#0369A1',
    reward: { header: '#4FB3F6', completed: '#0A5BD6', pending: '#EAF1FD', border: '#D5E2F7' },
    notifications: {
      selected: '#0057FF', accent: '#0A5BD6', badge: '#E3EEFF',
      unread: '#EAF1FD', border: '#D5E2F7', iconCircle: '#DCEBFF',
    },
    tiles: ['#E3F5FD', '#B3E3F8', '#8AD5F5', '#63C4F0', '#37B3E8', '#0675AA', '#0369A1', '#034975'],
  },
} as const;

export const notificationGiftColor = '#D89400';
export type NotificationPalette = (typeof profileThemes)[keyof typeof profileThemes]['notifications'];

export function getProfileTheme(savedGender?: string | null) {
  return savedGender === 'Female' ? profileThemes.pink : profileThemes.blue;
}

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
