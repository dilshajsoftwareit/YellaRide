export const palettes = {
  Female: {
    primary: '#D6246E', primaryGradient: ['#D6246E', '#F0609E'],
    primarySoft: '#FDE7F0', primaryDisabled: '#EFB3CB',
    deep: '#9E174F', night: '#FF91BD', nightSoft: '#492338', nightDisabled: '#66344B',
    wash: '#FFF5FA', wave: '#FFDEEC',
  },
  Male: {
    primary: '#0057FF', primaryGradient: ['#0057FF', '#4D8DFF'],
    primarySoft: '#EAF1FF', primaryDisabled: '#A9C4F5',
    deep: '#0B2E8A', night: '#78A7FF', nightSoft: '#253652', nightDisabled: '#354766',
    wash: '#F4F8FF', wave: '#C4EBFC',
  },
} as const;

type Palette = (typeof palettes)[keyof typeof palettes];

export const colors: Palette & {
  mapBlue: string; power: string; powerDark: string; powerLight: string; white: string; surface: string; ink: string; muted: string;
  success: string; danger: string; background: string; border: string; divider: string; section: string; scheme: 'light' | 'dark';
  successSurface: string; dangerSurface: string; warningSurface: string; disabledSurface: string; subtleSurface: string;
  accent: string; lightBlueSurface: string; warmYellowSurface: string; lavenderSurface: string; mintSurface: string;
} = {
  ...palettes.Male,
  mapBlue: palettes.Male.primary,
  power: palettes.Male.primary,
  powerDark: '#0B2E8A',
  powerLight: palettes.Male.primarySoft,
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
  successSurface: '#E8F6EE', dangerSurface: '#FDECEA', warningSurface: '#FFF6DD', disabledSurface: palettes.Male.primaryDisabled,
  subtleSurface: '#F4F7FD',
  accent: '#FFC107',
  lightBlueSurface: palettes.Male.primarySoft,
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
  blue: { ...profileBase, wallpaper: 'Male', fill: '#B3E3F8', soft: palettes.Male.primarySoft, accent: palettes.Male.primary,
    reward: { header: '#4FB3F6', completed: palettes.Male.primary, pending: '#EAF1FD', border: '#D5E2F7' },
    notifications: {
      selected: palettes.Male.primary, accent: palettes.Male.primary, badge: '#E3EEFF',
      unread: '#EAF1FD', border: '#D5E2F7', iconCircle: '#DCEBFF',
    },
    tiles: ['#E3F5FD', '#B3E3F8', '#8AD5F5', '#63C4F0', '#37B3E8', '#0675AA', '#0369A1', '#034975'],
  },
} as const;

export const notificationGiftColor = '#D89400';
export type NotificationPalette = (typeof profileThemes)[keyof typeof profileThemes]['notifications'];

export function getProfileTheme(savedGender?: string | null) {
  const wallpaper = savedGender === 'Female' || savedGender === 'Prefer not to say' ? savedGender : 'Male';
  return { ...profileThemes.blue, wallpaper } as const;
}

export function applyColorScheme(scheme: 'light' | 'dark') {
  const dark = scheme === 'dark';
  const palette = palettes.Male;
  Object.assign(colors, palette, {
    lightBlueSurface: palette.primarySoft,
    scheme,
    mapBlue: dark ? palettes.Male.night : palettes.Male.primary,
    white: '#FFFFFF',
    surface: dark ? '#151B26' : '#FFFFFF',
    ink: dark ? '#F3F6FC' : '#0F1B33',
    muted: dark ? '#AAB5C5' : '#5F6B7A',
    power: dark ? palette.night : palette.primary,
    powerDark: dark ? palette.night : palette.deep,
    powerLight: dark ? palette.nightSoft : palette.primarySoft,
    background: dark ? '#0D121B' : '#F4F7FD',
    border: dark ? '#354154' : '#D8E2F5',
    divider: dark ? '#293243' : '#EEF2FA',
    section: dark ? palette.night : palette.deep,
    successSurface: dark ? '#183326' : '#E8F6EE',
    dangerSurface: dark ? '#3A2224' : '#FDECEA',
    warningSurface: dark ? '#3A321C' : '#FFF6DD',
    disabledSurface: dark ? palette.nightDisabled : palette.primaryDisabled,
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
