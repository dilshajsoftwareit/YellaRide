import { afterEach, expect, it } from 'vitest';
import { applyColorScheme, colors, getProfileTheme } from './colors';
import { themedStyles } from './runtime';

afterEach(() => applyColorScheme('light'));

it.each(['Male', 'Other', '', null, undefined])('defaults to blue for %s', gender => {
  expect(getProfileTheme(gender).wallpaper).toBe('Male');
});

it.each(['Female', 'Prefer not to say'])('selects the wave for %s and keeps blue controls', gender => {
  expect(getProfileTheme(gender)).toMatchObject({ wallpaper: gender, accent: '#0057FF' });
});

it('refreshes cached styles across dark mode and logout', () => {
  const read = themedStyles(() => ({ link: colors.power, chip: colors.powerLight }));
  applyColorScheme('light');
  expect(read()).toEqual({ link: '#0057FF', chip: '#EAF1FF' });
  applyColorScheme('dark');
  const dark = read();
  expect(dark).toEqual({ link: '#78A7FF', chip: '#253652' });
  expect(read()).toBe(dark);
  applyColorScheme('light');
  expect(read()).toEqual({ link: '#0057FF', chip: '#EAF1FF' });
});
