import { describe, expect, it } from 'vitest';
import { editMobile } from './mobileInput';

const phone = '9876543210';
const caret = (at: number) => ({ start: at, end: at });

describe('login mobile field', () => {
  it('accepts all ten digits one at a time', () => {
    let value = '';
    for (const digit of phone) {
      value = editMobile(value, value + digit, caret(value.length)).phone;
    }
    expect(value).toBe(phone);
  });

  it('ignores an eleventh digit at every cursor position and keeps the cursor', () => {
    for (let i = 0; i <= phone.length; i++) {
      for (const digit of '079') {
        const raw = phone.slice(0, i) + digit + phone.slice(i);
        expect(editMobile(phone, raw, caret(i))).toEqual({ phone, selection: caret(i), overflow: false });
      }
    }
  });

  it('allows middle deletion, insertion, selected replacement and explicit clearing', () => {
    const shorter = editMobile(phone, '987643210', caret(5));
    expect(shorter.phone).toBe('987643210');
    expect(editMobile(shorter.phone, '9876243210', caret(4)).phone).toBe('9876243210');
    expect(editMobile(phone, '9876003210', { start: 4, end: 6 }).phone).toBe('9876003210');
    expect(editMobile(phone, '', { start: 0, end: 10 }).phone).toBe('');
  });

  it.each([
    ['+91 98765 43210', phone], ['919876543210', phone], ['09876543210', phone],
    ['987-65 432-10', phone], ['9198765432', '9198765432'], ['98a76', '9876'],
  ])('formats %s without truncation', (raw, expected) => {
    expect(editMobile('', raw, caret(0))).toEqual({ phone: expected, overflow: false, selection: undefined });
  });

  it.each(['12345678901', '449876543210', '9198765432101', '98 765-432 109'])(
    'keeps the previous value and reports invalid paste %s until corrected', raw => {
      const selection = { start: 0, end: 10 };
      const rejected = editMobile(phone, raw, selection);
      expect(rejected).toEqual({ phone, selection, overflow: true });
      expect(editMobile(rejected.phone, '+91 98765 43210', selection).overflow).toBe(false);
    },
  );

  it('does not let non-digits erase selected digits', () => {
    expect(editMobile(phone, 'abc', { start: 0, end: 10 }).phone).toBe(phone);
    expect(editMobile(phone, '987-3210', { start: 3, end: 6 }).phone).toBe(phone);
  });
});
