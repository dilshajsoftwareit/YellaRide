import { checkIdentityUpdate } from './profileRules';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { nationalPhone, verifiedPhone } from './verifiedPhone';
import { isValidEmail } from './auth';

export type VerifiedMethod = 'phone' | 'email';

export type Profile = {
  name: string;
  phone: string;
  email: string;
  gender: string;
  photo?: string;
  dob?: string; // stored as YYYY-MM-DD
  addressLine?: string;
  area?: string;
  city?: string;
  pincode?: string;
  verifiedMethod?: VerifiedMethod;
};

// "userPhone" is the account id: the first contact the account was created with (phone or email).
const KEYS = {
  name: 'userName',
  phone: 'userPhone',
  email: 'userEmail',
  gender: 'userGender',
  photo: 'userPhoto',
  dob: 'userDob',
  addressLine: 'userAddrLine',
  area: 'userAddrArea',
  city: 'userAddrCity',
  pincode: 'userAddrPin',
  contactPhone: 'userContactPhone', // legacy editable override
};

const FIELDS = [
  'name', 'email', 'gender', 'photo', 'dob', 'addressLine', 'area', 'city', 'pincode',
] as const;

// A copy of each account's profile, so it is recognised after logging out.
const SNAP = 'profileSnap:';
// contact (phone or lowercased email) -> account id. Any linked contact can log in.
const LINK = 'contactLink:';
// account id -> backend user UUID (kept after logout so the user is not registered twice)
const BACKEND_ID = 'backendUserId:';

export const PROFILE_KEYS = Object.values(KEYS);

export type Identity = { method: VerifiedMethod; value: string };

export async function getBackendUserId(accountId: string): Promise<string | null> {
  return AsyncStorage.getItem(BACKEND_ID + accountId);
}

const isEmailId = (id: string | null) => !!id && id.includes('@');
const norm = (c: string) => c.trim().toLowerCase();

// ---------- contact links ----------

// Which account owns this phone or email? null if nobody.
// Later: the server answers this.
export async function getContactOwner(contact: string): Promise<string | null> {
  if (!contact) return null;
  const linked = await AsyncStorage.getItem(LINK + norm(contact));
  if (linked) return linked;
  // The account's own id counts as linked once its profile exists.
  const own = await AsyncStorage.getItem(SNAP + norm(contact));
  return own ? contact : null;
}

async function linkContact(contact: string, accountId: string) {
  if (!contact || norm(contact) === norm(accountId)) return;
  const existing = await AsyncStorage.getItem(LINK + norm(contact));
  // Never take a contact that belongs to another account.
  if (!existing || existing === accountId) {
    await AsyncStorage.setItem(LINK + norm(contact), accountId);
  }
}

async function unlinkContact(contact: string | null, accountId: string) {
  if (!contact) return;
  const existing = await AsyncStorage.getItem(LINK + norm(contact));
  if (existing === accountId) await AsyncStorage.removeItem(LINK + norm(contact));
}

// The account a phone or email belongs to. Falls back to the contact itself (a new account).
async function resolveAccount(contact: string): Promise<string> {
  // Phone OTPs must never resolve through old editable contact aliases.
  if (!isEmailId(contact)) {
    const id = nationalPhone(contact);
    if (!id) throw new Error('Invalid mobile');
    return id;
  }
  const linked = await AsyncStorage.getItem(LINK + norm(contact));
  if (linked) return linked;

  // Profiles saved before links existed: find one that already has this email.
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(SNAP));
    for (const k of keys) {
      const accountId = k.slice(SNAP.length);
      if (accountId === contact) continue;
      const raw = await AsyncStorage.getItem(k);
      if (!raw) continue;
      const p = JSON.parse(raw) as Profile;
      const sameEmail = !!p.email && norm(p.email) === norm(contact);
      if (sameEmail) {
        await linkContact(contact, accountId);
        return accountId;
      }
    }
  } catch {
    // fall through
  }
  return contact;
}

// ---------- identity and profile ----------

// Who is logged in and how the account was created.
export async function getIdentity(): Promise<Identity | null> {
  const id = await AsyncStorage.getItem(KEYS.phone);
  if (!id) return null;
  return { method: isEmailId(id) ? 'email' : 'phone', value: id };
}


// Keep account IDs stable for history and rewards. Store international phones
// in snapshots and supply national digits to existing mobile forms.
async function repairPhones() {
  for (const key of await AsyncStorage.getAllKeys()) {
    if (key.startsWith(LINK) && nationalPhone(key.slice(LINK.length))) {
      await AsyncStorage.removeItem(key);
    }
    if (!key.startsWith(SNAP)) continue;
    const phone = verifiedPhone(key.slice(SNAP.length));
    if (!phone) continue;
    const raw = await AsyncStorage.getItem(key);
    if (!raw) continue;
    let profile;
    try { profile = JSON.parse(raw); } catch { continue; }
    if (profile && typeof profile.name === 'string' && profile.phone !== phone) {
      await AsyncStorage.setItem(key, JSON.stringify({ ...profile, phone }));
    }
  }
  await AsyncStorage.removeItem(KEYS.contactPhone);
}

let repairs: Promise<void> | undefined;
function ensureRepaired() {
  return repairs ??= repairPhones().catch(error => {
    repairs = undefined;
    throw error;
  });
}

async function storeSnapshot(id: string, profile: Profile) {
  await AsyncStorage.setItem(SNAP + id, JSON.stringify({ ...profile, phone: verifiedPhone(id) }));
}

export async function getProfile(): Promise<Profile> {
  await ensureRepaired();
  const out: Profile = {
    name: '', phone: '', email: '', gender: '', photo: '', dob: '',
    addressLine: '', area: '', city: '', pincode: '',
  };
  const id = await AsyncStorage.getItem(KEYS.phone);
  const viaEmail = isEmailId(id);
  out.verifiedMethod = id ? (viaEmail ? 'email' : 'phone') : undefined;
  out.phone = nationalPhone(id);
  for (const f of FIELDS) {
    const v = await AsyncStorage.getItem(KEYS[f]);
    out[f] = v ?? '';
  }
  if (viaEmail && !out.email && id) out.email = id;
  return out;
}

type ProfilePatch = Partial<Omit<Profile, 'email'>> & { email?: string | null };

const profileOrigin = process.env.EXPO_PUBLIC_PROFILE_API_URL;

async function requestProfile(id: string, method: 'GET' | 'PUT' | 'POST', patch?: ProfilePatch) {
  if (!profileOrigin?.startsWith('https://')) throw new Error('Secure profile API required');
  const { getItemAsync } = await import('expo-secure-store');
  const token = await getItemAsync('accessToken');
  if (!token) throw new Error('Sign in required');
  const response = await fetch(profileOrigin + '/users/me', {
    method,
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'X-Expected-Account': id,
    },
    body: patch ? JSON.stringify(patch) : undefined,
  });
  if (method === 'GET' && response.status === 404) return null;
  if (!response.ok) throw new Error('Profile request failed: ' + response.status);
  if (method !== 'GET') return null;
  return await response.json() as Profile;
}

// Serialize first writes so two saves cannot both see an unset gender.
let pendingSave = Promise.resolve();
export function saveProfile(p: ProfilePatch): Promise<void> {
  const patch = { ...p };
  const account = AsyncStorage.getItem(KEYS.phone);
  const result = pendingSave.then(async () => persistProfile(patch, await account));
  pendingSave = result.catch(() => undefined);
  return result;
}

async function persistProfile(p: ProfilePatch, expectedId: string | null): Promise<void> {
  const id = await AsyncStorage.getItem(KEYS.phone);
  if (!id || id !== expectedId) throw new Error('No active account');
  const current = await getProfile();
  checkIdentityUpdate(current, p);
  if (p.email != null && !isValidEmail(p.email)) throw new Error('Invalid email');
  if ('phone' in p) throw new Error('Contact support to correct your phone');
  if (p.email) {
    const owner = await getContactOwner(norm(p.email));
    if (owner && owner !== id) throw new Error('Contact already linked');
  }
  if (profileOrigin) {
    await requestProfile(id, current.name ? 'PUT' : 'POST', p);
  }
  const oldEmail = await AsyncStorage.getItem(KEYS.email);
  if (await AsyncStorage.getItem(KEYS.phone) !== id) throw new Error('Account changed');
  for (const f of FIELDS) {
    const v = p[f];
    if (v === undefined) continue;
    if (v === null) {
      await AsyncStorage.removeItem(KEYS[f]);
      continue;
    }
    if (v) await AsyncStorage.setItem(KEYS[f], v);
    else await AsyncStorage.removeItem(KEYS[f]);
  }

  const accountId = await AsyncStorage.getItem(KEYS.phone);
  if (accountId !== id) throw new Error('Account changed');

  if (p.email !== undefined) {
    const newEmail = p.email ?? '';
    if (oldEmail && norm(oldEmail) !== norm(newEmail)) await unlinkContact(oldEmail, accountId);
    if (newEmail) await linkContact(newEmail, accountId);
  }

  // Keep a copy for this account.
  const full = await getProfile();
  if (full.name) await storeSnapshot(accountId, full);

}

// Called after the OTP is verified. "contact" is the phone or email the user logged in with.
// Returns the account id (use it for activateUser) and whether the account already has a profile.
// Later: the server returns this from POST /auth/otp/verify.
export async function loginAs(contact: string): Promise<{ hasProfile: boolean; accountId: string }> {
  await ensureRepaired();
  const accountId = await resolveAccount(norm(contact));
  const viaEmail = isEmailId(accountId);
  const prevId = await AsyncStorage.getItem(KEYS.phone);
  const prevName = await AsyncStorage.getItem(KEYS.name);

  // A configured server is authoritative, including after support corrections.
  if (profileOrigin) {
    const remote = await requestProfile(accountId, 'GET');
    if (remote) await storeSnapshot(accountId, remote);
    else await AsyncStorage.removeItem(SNAP + accountId);
  }

  // Same account, profile still on the phone.
  if (!profileOrigin && prevId === accountId && prevName) return { hasProfile: true, accountId };

  await AsyncStorage.setItem(KEYS.phone, accountId);
  await AsyncStorage.removeItem(KEYS.contactPhone);
  // Clear anything left by a previous account so it does not carry over.
  await AsyncStorage.multiRemove(FIELDS.map((f) => KEYS[f]));

  // Existing account: bring its saved profile back.
  try {
    const snap = await AsyncStorage.getItem(SNAP + accountId);
    if (snap) {
      const p = JSON.parse(snap) as Profile;
      if (!p || typeof p.name !== 'string' || FIELDS.some(f => p[f] != null && typeof p[f] !== 'string')) {
        return { hasProfile: false, accountId };
      }
      for (const f of FIELDS) {
        const v = p[f];
        if (v) await AsyncStorage.setItem(KEYS[f], v);
      }
      if (viaEmail && !p.email) await AsyncStorage.setItem(KEYS.email, accountId);
      return { hasProfile: !!p.name, accountId };
    }
  } catch {
    // fall through to a fresh profile
  }

  // A new account. An email account starts with its verified email filled in.
  if (viaEmail) await AsyncStorage.setItem(KEYS.email, accountId);
  return { hasProfile: false, accountId };
}

export type ProfileStatus = {
  percent: number;
  missing: string[];
  phoneVerified: boolean;
  emailVerified: boolean;
  active: boolean;
};

export function getProfileStatus(p: Profile): ProfileStatus {
  const missing: string[] = [];
  if (!p.name) missing.push('name');
  if (!p.gender) missing.push('gender');
  if (!p.photo) missing.push('photo');
  if (!p.dob) missing.push('date of birth');
  if (!p.addressLine || !p.pincode) missing.push('address');
  const phoneVerified = p.verifiedMethod ? p.verifiedMethod === 'phone' : !!p.phone;
  const emailVerified = p.verifiedMethod === 'email';
  const contactVerified = phoneVerified || emailVerified;
  // Email is optional, so it is not counted. 5 fields can be missing, plus the verified contact.
  const done = (contactVerified ? 1 : 0) + (5 - missing.length);
  return { percent: Math.round((done / 6) * 100), missing, phoneVerified, emailVerified, active: true };
}
