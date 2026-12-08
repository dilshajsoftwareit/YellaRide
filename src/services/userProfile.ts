import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerPassenger, updateUser, updatePassengerProfile, parseApiError } from './userApi';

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
  contactPhone: 'userContactPhone', // mobile number of an account whose id is an email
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
  const own = await AsyncStorage.getItem(SNAP + contact);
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
  const linked = await AsyncStorage.getItem(LINK + norm(contact));
  if (linked) return linked;

  // Profiles saved before links existed: find one that already has this phone or email.
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(SNAP));
    for (const k of keys) {
      const accountId = k.slice(SNAP.length);
      if (accountId === contact) continue;
      const raw = await AsyncStorage.getItem(k);
      if (!raw) continue;
      const p = JSON.parse(raw) as Profile;
      const sameEmail = !!p.email && norm(p.email) === norm(contact);
      const samePhone = !!p.phone && p.phone === contact && accountId !== contact;
      if (sameEmail || samePhone) {
        await linkContact(contact, accountId);
        return accountId;
      }
    }
  } catch (e) {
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

// Local storage for now. Later: GET /users/me and PUT /users/me.
export async function getProfile(): Promise<Profile> {
  const out: Profile = {
    name: '', phone: '', email: '', gender: '', photo: '', dob: '',
    addressLine: '', area: '', city: '', pincode: '',
  };
  const id = await AsyncStorage.getItem(KEYS.phone);
  const viaEmail = isEmailId(id);
  out.verifiedMethod = id ? (viaEmail ? 'email' : 'phone') : undefined;
  out.phone = viaEmail ? (await AsyncStorage.getItem(KEYS.contactPhone)) ?? '' : id ?? '';
  for (const f of FIELDS) {
    const v = await AsyncStorage.getItem(KEYS[f]);
    out[f] = v ?? '';
  }
  if (viaEmail && !out.email && id) out.email = id;
  return out;
}

// ---------- backend sync ----------

// TEMPORARY password until the backend team decides how OTP users register.
const tempPassword = () => 'Yr' + Math.random().toString(36).slice(2, 12) + '9!';

// One sync at a time, so two quick saves cannot register the same user twice.
let syncQueue: Promise<void> = Promise.resolve();

async function syncToBackend(accountId: string, p: Partial<Profile>) {
  try {
    const full = await getProfile();
    let userId = await AsyncStorage.getItem(BACKEND_ID + accountId);
    let registered = false;

    if (!userId) {
      // Register only when we have both a name and a mobile number.
      if (!full.name || !full.phone) return;
      const user = await registerPassenger({
        fullName: full.name,
        email: full.email || undefined,
        phoneNumber: full.phone,
        password: tempPassword(),
      });
      userId = user.id;
      registered = true;
      await AsyncStorage.setItem(BACKEND_ID + accountId, userId as string);
      console.log('[sync] registered, backend id =', userId);
    } else if (p.name !== undefined || p.email !== undefined) {
      await updateUser(userId, { fullName: full.name, email: full.email || undefined });
      console.log('[sync] user updated');
    }

    if (registered || p.dob !== undefined || p.gender !== undefined) {
      await updatePassengerProfile(userId as string, {
        dateOfBirth: full.dob || undefined,
        gender: full.gender || undefined,
      });
      console.log('[sync] passenger profile updated');
    }
  } catch (err) {
    console.log('[sync] failed:', JSON.stringify(parseApiError(err)));
  }
}

export async function saveProfile(p: Partial<Profile>): Promise<void> {
  const id = await AsyncStorage.getItem(KEYS.phone);
  const viaEmail = isEmailId(id);
  const oldEmail = await AsyncStorage.getItem(KEYS.email);
  const oldContactPhone = viaEmail ? await AsyncStorage.getItem(KEYS.contactPhone) : null;

  if (p.phone !== undefined) {
    if (viaEmail) {
      if (p.phone) await AsyncStorage.setItem(KEYS.contactPhone, p.phone);
      else await AsyncStorage.removeItem(KEYS.contactPhone);
    } else {
      await AsyncStorage.setItem(KEYS.phone, p.phone);
    }
  }
  for (const f of FIELDS) {
    const v = p[f];
    if (v === undefined) continue;
    if (v) await AsyncStorage.setItem(KEYS[f], v);
    else await AsyncStorage.removeItem(KEYS[f]);
  }

  const accountId = await AsyncStorage.getItem(KEYS.phone);
  if (!accountId) return;

  // Link the email and the extra mobile number to this account, so either one can log in.
  if (p.email !== undefined) {
    if (oldEmail && norm(oldEmail) !== norm(p.email)) await unlinkContact(oldEmail, accountId);
    if (p.email) await linkContact(p.email, accountId);
  }
  if (viaEmail && p.phone !== undefined) {
    if (oldContactPhone && oldContactPhone !== p.phone) await unlinkContact(oldContactPhone, accountId);
    if (p.phone) await linkContact(p.phone, accountId);
  }

  // Keep a copy for this account.
  const full = await getProfile();
  if (full.name) await AsyncStorage.setItem(SNAP + accountId, JSON.stringify(full));

  // Send to the backend in the background (does not block the screen).
  syncQueue = syncQueue.then(() => syncToBackend(accountId, p));
}

// Called after the OTP is verified. "contact" is the phone or email the user logged in with.
// Returns the account id (use it for activateUser) and whether the account already has a profile.
// Later: the server returns this from POST /auth/otp/verify.
export async function loginAs(contact: string): Promise<{ hasProfile: boolean; accountId: string }> {
  const accountId = await resolveAccount(contact);
  const viaEmail = isEmailId(accountId);
  const prevId = await AsyncStorage.getItem(KEYS.phone);
  const prevName = await AsyncStorage.getItem(KEYS.name);

  // Same account, profile still on the phone.
  if (prevId === accountId && prevName) return { hasProfile: true, accountId };

  await AsyncStorage.setItem(KEYS.phone, accountId);
  await AsyncStorage.removeItem(KEYS.contactPhone);
  // Clear anything left by a previous account so it does not carry over.
  await AsyncStorage.multiRemove(FIELDS.map((f) => KEYS[f]));

  // Existing account: bring its saved profile back.
  try {
    const snap = await AsyncStorage.getItem(SNAP + accountId);
    if (snap) {
      const p = JSON.parse(snap) as Profile;
      for (const f of FIELDS) {
        const v = p[f];
        if (v) await AsyncStorage.setItem(KEYS[f], v);
      }
      if (viaEmail && p.phone) await AsyncStorage.setItem(KEYS.contactPhone, p.phone);
      if (viaEmail && !p.email) await AsyncStorage.setItem(KEYS.email, accountId);
      return { hasProfile: !!p.name, accountId };
    }
  } catch (e) {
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
  if (!p.email) missing.push('email');
  if (!p.gender) missing.push('gender');
  if (!p.photo) missing.push('photo');
  if (!p.dob) missing.push('date of birth');
  if (!p.addressLine || !p.pincode) missing.push('address');
  const phoneVerified = p.verifiedMethod ? p.verifiedMethod === 'phone' : !!p.phone;
  const emailVerified = p.verifiedMethod === 'email';
  const contactVerified = phoneVerified || emailVerified;
  const done = (contactVerified ? 1 : 0) + (6 - missing.length);
  return { percent: Math.round((done / 7) * 100), missing, phoneVerified, emailVerified, active: true };
}