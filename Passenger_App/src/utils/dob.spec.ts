import { describe, expect, it } from 'vitest';
import { getLatestSelectableDobDate, parseDob } from './dob';

describe('date of birth validation', () => {
  const today = new Date(2026, 11, 9, 12);

  it('converts the calendar display format to an ISO date', () => {
    expect(parseDob('09 Dec 2008', today)).toBe('2008-12-09');
  });

  it('accepts the exact minimum age and rejects a younger date', () => {
    expect(parseDob('09 Dec 2010', today)).toBe('2010-12-09');
    expect(parseDob('10 Dec 2010', today)).toBeNull();
  });

  it('caps the latest selectable date at the minimum-age cutoff', () => {
    expect(getLatestSelectableDobDate(today)).toEqual(new Date(2010, 11, 9));
    expect(parseDob('10 Dec 2026', today)).toBeNull();
  });
});
