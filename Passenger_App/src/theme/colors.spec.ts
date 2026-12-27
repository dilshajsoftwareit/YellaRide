import { afterEach, expect, it } from 'vitest';
import { applyColorScheme, colors, getProfileTheme } from './colors';
import { themedStyles } from './runtime';

afterEach(() => applyColorScheme('light'));

it.each(['Other', 'unknown', '', null, undefined])('defaults to white for %s', gender => {
  expect(getProfileTheme(gender).wallpaper).toBeNull();
});

it.each(['Male', 'Female', 'Prefer not to say'])('selects the wave for %s and keeps blue controls', gender => {
  expect(getProfileTheme(gender)).toMatchObject({ wallpaper: gender, accent: '#0057FF' });
});

it('refreshes cached styles across dark mode and logout', () => {
  const read = themedStyles(() => ({ link: colors.power, chip: colors.powerLight }));
  applyColorScheme('light');
  expect(read()).toEqual({ link: '#0057FF', chip: '#F1F2F4' });
  applyColorScheme('dark');
  const dark = read();
  expect(dark).toEqual({ link: '#78A7FF', chip: '#F1F2F4' });
  expect(read()).toBe(dark);
  applyColorScheme('light');
  expect(read()).toEqual({ link: '#0057FF', chip: '#F1F2F4' });
});

it('refreshes mounted styles when gender changes without changing the brand', () => {
  const read = themedStyles(() => [colors.primarySoft, colors.powerLight, colors.primaryDisabled, colors.primary]);
  for (const [gender, soft, fill] of [
    ['Male', '#C6EAFA', '#B3E2F9'],
    ['Prefer not to say', '#E2E5F4', '#D3D7EF'],
    ['Female', '#FCE0EE', '#FBCFE3'],
    ['', '#F1F2F4', '#E1E3E7'],
  ]) {
    const theme = getProfileTheme(gender);
    applyColorScheme('light', theme);
    expect(read()).toEqual([soft, soft, fill, '#0057FF']);
    expect(theme.buttonFill).toBe(fill);
    expect(theme.notifications.iconCircle).toBe(soft);
  }
});
