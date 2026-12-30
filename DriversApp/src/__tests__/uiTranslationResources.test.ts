import en from '../i18n/en.json';
import hi from '../i18n/hi.json';
import te from '../i18n/te.json';
import keys from '../i18n/uiTextKeys.json';

function flatten(node: unknown, prefix = ''): Map<string, string> {
  const result = new Map<string, string>();
  if (typeof node === 'string') {
    result.set(prefix, node);
  } else if (node && typeof node === 'object') {
    for (const [name, value] of Object.entries(node)) {
      for (const [key, text] of flatten(value, prefix ? `${prefix}.${name}` : name)) {
        result.set(key, text);
      }
    }
  }
  return result;
}

describe('App translation coverage', () => {
  const english = flatten(en);
  const hindi = flatten(hi);
  const telugu = flatten(te);
  const lookup: Record<string, string> = keys;
  test('every locale has the same resource keys', () => {
    expect([...hindi.keys()].sort()).toEqual([...english.keys()].sort());
    expect([...telugu.keys()].sort()).toEqual([...english.keys()].sort());
  });

  test('all static UI mappings point to valid locale resources', () => {
    for (const key of Object.values(lookup)) {
      expect(english.has(key)).toBe(true);
      expect(hindi.has(key)).toBe(true);
      expect(telugu.has(key)).toBe(true);
    }
  });

  test.each([
    'earnings & payments',
    'safety & support',
    'driver training',
    'nearby rides',
    'arrived at pickup',
    'passenger fare',
    'wallet management',
    'payment confirmed',
    'no trips match these filters. try another date or go online to find your next ride.',
  ])('localizes %s in Hindi and Telugu', (label) => {
    const key = lookup[label];
    expect(key).toBeTruthy();
    expect(hindi.get(key)).toMatch(/[\u0900-\u097f]/);
    expect(telugu.get(key)).toMatch(/[\u0c00-\u0c7f]/);
  });
});


test('all four gender labels are available in each locale', () => {
  for (const locale of [en, hi, te]) {
    const labels = [locale.onboarding.genderMale, locale.onboarding.genderFemale, locale.onboarding.genderOther, locale.onboarding.genderPreferNotToSay];
    expect(new Set(labels).size).toBe(4);
    expect(labels.every(Boolean)).toBe(true);
  }
});
