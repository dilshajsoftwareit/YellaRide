import AsyncStorage from '@react-native-async-storage/async-storage';

export type EmergencyContact = { name: string; phone: string };

export const MAX_CONTACTS = 5;

// A valid Indian mobile number: 10 digits starting with 6 to 9.
export const MOBILE_RE = /^[6-9]\d{9}$/;

// Normalize an Indian mobile number with optional country code, spaces or leading zero.
// Returns null if it is not a valid mobile number.
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, '');
  let ten = '';
  if (d.length === 10) ten = d;
  else if (d.length === 11 && d.startsWith('0')) ten = d.slice(1);
  else if (d.length === 12 && d.startsWith('91')) ten = d.slice(2);
  else if (d.length === 13 && d.startsWith('091')) ten = d.slice(3);
  return MOBILE_RE.test(ten) ? ten : null;
}

// Saved per phone number, on this phone only.
async function storageKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return 'emergency:' + phone;
}

export async function getEmergencyContacts(): Promise<EmergencyContact[]> {
  try {
    const raw = await AsyncStorage.getItem(await storageKey());
    if (!raw) return [];
    const data = JSON.parse(raw);
    // Earlier versions saved a single contact, so accept that too.
    return Array.isArray(data) ? data : [data];
  } catch (e) {
    return [];
  }
}

export async function saveEmergencyContacts(list: EmergencyContact[]): Promise<void> {
  await AsyncStorage.setItem(await storageKey(), JSON.stringify(list.slice(0, MAX_CONTACTS)));
}

// The first saved contact. Used by the Safety screen.
export async function getEmergencyContact(): Promise<EmergencyContact | null> {
  const list = await getEmergencyContacts();
  return list[0] ?? null;
}
