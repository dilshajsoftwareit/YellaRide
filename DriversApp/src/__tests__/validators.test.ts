import {
  isValidBankAccount,
  isValidAadhaar,
  isValidIfsc,
  isValidIndianMobile,
  isValidOtp,
  isValidPan,
  isValidUpiId,
  isValidVehicleReg,
  maskDocumentNumber,
  sanitizeMobile,
  validateWithdrawalAmount,
} from '../utils/validators';

describe('validators', () => {
  test('validates Indian mobile numbers', () => {
    expect(isValidIndianMobile('9876543210')).toBe(true);
    expect(isValidIndianMobile('6123456789')).toBe(true);
    expect(isValidIndianMobile('1234567890')).toBe(false);
    expect(isValidIndianMobile('98765')).toBe(false);
    expect(sanitizeMobile('+91 98765-43210')).toBe('9876543210');
  });

  test('validates 6-digit and 4-digit OTPs', () => {
    expect(isValidOtp('123456', 6)).toBe(true);
    expect(isValidOtp('1234', 4)).toBe(true);
    expect(isValidOtp('123', 4)).toBe(false);
    expect(isValidOtp('12ab56', 6)).toBe(false);
  });

  test('validates PAN format and masks identity numbers', () => {
    expect(isValidPan('ABCDE1234F')).toBe(true);
    expect(isValidPan('abcde1234f')).toBe(true);
    expect(isValidPan('ABCD1234F')).toBe(false);
    expect(isValidPan('ABCDE12345')).toBe(false);
    expect(maskDocumentNumber('ABCDE1234F')).toBe('••••234F');
    expect(maskDocumentNumber('••••234F')).toBe('••••234F');
  });

  test('validates Aadhaar length and checksum without accepting non-digits', () => {
    expect(isValidAadhaar('2367 1234 3243')).toBe(true);
    expect(isValidAadhaar('236712343244')).toBe(false);
    expect(isValidAadhaar('23671234324A')).toBe(false);
    expect(isValidAadhaar('123456789012')).toBe(false);
  });

  test('validates Indian vehicle registration numbers', () => {
    expect(isValidVehicleReg('TS09EF4821')).toBe(true);
    expect(isValidVehicleReg('ts 09 ef 4821')).toBe(true);
    expect(isValidVehicleReg('KA01M1234')).toBe(true);
    expect(isValidVehicleReg('INVALID')).toBe(false);
  });

  test('validates bank, IFSC, and UPI IDs', () => {
    expect(isValidUpiId('ramesh.driver@okaxis')).toBe(true);
    expect(isValidUpiId('invalid-upi')).toBe(false);
    expect(isValidIfsc('SBIN0001234')).toBe(true);
    expect(isValidIfsc('SBIN1001234')).toBe(false);
    expect(isValidBankAccount('123456789012')).toBe(true);
    expect(isValidBankAccount('12345')).toBe(false);
  });

  test('validates withdrawal amount bounds', () => {
    expect(validateWithdrawalAmount('500', 1850, 100)).toEqual({ valid: true, amount: 500 });
    expect(validateWithdrawalAmount('50', 1850, 100).valid).toBe(false);
    expect(validateWithdrawalAmount('2500', 1850, 100).valid).toBe(false);
    expect(validateWithdrawalAmount('0', 1850, 100).valid).toBe(false);
  });
});
