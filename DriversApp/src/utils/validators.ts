import { getIndiaDateParts } from './istDate';
import { normalizeIndianMobile } from './otpAuth';

export function sanitizeMobile(raw: string): string {
  return normalizeIndianMobile(raw);
}

export function isValidEmail(email: string): boolean {
  const clean = email.trim();
  if (!clean) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function isValidIndianMobile(mobile: string): boolean {
  const digits = mobile.replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(digits);
}

export function isValidOtp(otp: string, expectedLength = 6): boolean {
  const digits = otp.replace(/\D/g, '');
  return digits.length === expectedLength && /^\d+$/.test(digits);
}

export function isValidPan(pan: string): boolean {
  return /^[A-Z]{5}\d{4}[A-Z]$/.test(pan.trim().toUpperCase());
}

export function isValidAadhaar(aadhaar: string): boolean {
  const digits = aadhaar.replace(/\D/g, '');
  // Client-side validation only checks shape. Authenticity and checksum validation
  // belong to the authorized backend verification service.
  return /^\d{12}$/.test(digits);
}

export function maskDocumentNumber(value: string): string {
  const visibleCharacters = value.replace(/[^A-Z0-9]/gi, '').slice(-4);
  return visibleCharacters ? `••••${visibleCharacters}` : '••••';
}

export function formatAadhaarDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function maskAadhaarNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return 'XXXX XXXX XXXX';
  return `XXXX XXXX ${digits.slice(-4)}`;
}

export function maskPanNumber(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 4) return '••••••••••';
  return `•••••${clean.slice(-5)}`;
}

export function maskDlNumber(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

export function isValidDlNumber(dl: string): boolean {
  const clean = dl.trim().toUpperCase().replace(/[\s-]/g, '');
  // Standard Indian DL: 2-letter state code + 2-digit RTO + 4-13 alphanumeric chars (total 8-17)
  return /^[A-Z]{2}\d{2}[A-Z0-9]{4,13}$/.test(clean);
}

export function isValidDob(dob: string, referenceDate: Date = new Date()): boolean {
  const trimmed = dob.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  let year: number;
  let month: number;
  let day: number;
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return false;
  }
  const today = getIndiaDateParts(referenceDate);
  let age = today.year - year;
  if (today.month < month || (today.month === month && today.day < day)) {
    age -= 1;
  }
  return age >= 18 && age <= 90;
}

export function isValidVehicleYear(yearInput: string | number): boolean {
  const year = typeof yearInput === 'number' ? yearInput : Number(String(yearInput).trim());
  const maxYear = new Date().getUTCFullYear() + 1;
  return Number.isInteger(year) && year >= 1995 && year <= maxYear;
}

export function normalizeVehicleReg(reg: string): string {
  return reg.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidVehicleReg(reg: string): boolean {
  const clean = normalizeVehicleReg(reg);
  // Standard state RTO plate (e.g. AP31EF4821) OR MoRTH BH-series plate (e.g. 22BH1234AA)
  return (
    /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{3,4}$/.test(clean) ||
    /^\d{2}BH\d{4}[A-HJ-NP-Z]{1,2}$/.test(clean)
  );
}

export function isValidLicenseDateRange(issued: string, expiry: string): boolean {
  if (!validIsoDate(issued) || !validIsoDate(expiry)) return false;
  const today = new Date().toISOString().slice(0, 10);
  return issued <= today && expiry > issued && expiry >= today;
}

function validIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isValidIfsc(ifsc: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase());
}

export function isValidUpiId(upi: string): boolean {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(upi.trim());
}

export function isValidBankAccount(accountNumber: string): boolean {
  const digits = accountNumber.replace(/\s+/g, '');
  return /^\d{9,18}$/.test(digits);
}

export function validateWithdrawalAmount(
  amountStr: string,
  availableBalance: number,
  minAmount = 100,
): { valid: boolean; amount: number; errorKey?: string } {
  const parsed = Number(amountStr);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { valid: false, amount: 0, errorKey: 'withdraw.errors.invalidAmount' };
  }
  if (parsed < minAmount) {
    return { valid: false, amount: parsed, errorKey: 'withdraw.errors.belowMin' };
  }
  if (parsed > availableBalance) {
    return { valid: false, amount: parsed, errorKey: 'withdraw.errors.exceedsBalance' };
  }
  return { valid: true, amount: Math.round(parsed) };
}
