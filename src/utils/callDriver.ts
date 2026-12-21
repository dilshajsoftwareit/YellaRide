import { Linking } from 'react-native';
import { localizedAlert } from '../i18n/Localized';
import type { Driver } from '../types/ride';

function normalizeIndianNumber(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return '91' + digits;
  if (/^91[6-9]\d{9}$/.test(digits)) return digits;
  return null;
}

// Opening tel: opens the system dial pad; it does not initiate or grant call permission.
// Android and iOS require no CALL_PHONE or phone permission for this flow.
export async function openDialPad(name: string, phone?: string) {
  const internationalNumber = phone ? normalizeIndianNumber(phone) : null;
  if (!internationalNumber) {
    localizedAlert('Call unavailable', 'A dialable phone number is not available for ' + name + '.');
    return;
  }

  try {
    await Linking.openURL('tel:+' + internationalNumber);
  } catch {
    localizedAlert('Could not open the dial pad', 'Open the phone app and dial manually.');
  }
}

export async function callDriver(driver: Driver) {
  localizedAlert('Demo driver', driver.name + ' is simulated. No call was placed.');
}
