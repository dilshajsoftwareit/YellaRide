// src/config/auth.js
// DEMO ONLY. The staff list below stands in for your database.
// When the backend is ready, replace the BODY of each function marked BACKEND with an API call.
// Login.jsx, App.jsx and Permissions.jsx will not need to change.

const OTP_KEY = 'yellaride_otp';
const STAFF_KEY = 'yellaride_staff';

// Demo mode shows the code on screen because no email is sent. Set to false with a real backend.
export const DEMO_SHOW_OTP = true;
export const OTP_LENGTH = 6;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 3;

export const ROLE_LABELS = {
  ADMIN: 'Admin',
  OPERATIONS_MANAGER: 'Operations Manager',
  SUPPORT_AGENT: 'Support Agent'
};

export const ROLE_WORKSPACE = {
  ADMIN: 'ADMIN',
  OPERATIONS_MANAGER: 'OPERATIONS',
  SUPPORT_AGENT: 'SUPPORT'
};

export const HOME_PAGE = {
  ADMIN: 'Overview',
  OPERATIONS_MANAGER: 'Operations Overview',
  SUPPORT_AGENT: 'Support & Complaints'
};

// Starting staff list. status 'approved' = can sign in. Anything else cannot.
const SEED_ACCOUNTS = [
  { username: 'admin',      email: 'admin@yellaride.com',      password: 'Admin@123',   role: 'ADMIN',              name: 'Admin User',         status: 'approved' },
  { username: 'operations', email: 'operations@yellaride.com', password: 'Ops@123',     role: 'OPERATIONS_MANAGER', name: 'Operations Manager', status: 'approved' },
  { username: 'support',    email: 'support@yellaride.com',    password: 'Support@123', role: 'SUPPORT_AGENT',      name: 'Support Agent',      status: 'approved' },
  { username: 'ravi.ops',   email: 'ravi@yellaride.com',       password: 'Ravi@1234',   role: 'OPERATIONS_MANAGER', name: 'Ravi Teja',          status: 'approved' },
  { username: 'anitha.s',   email: 'anitha@yellaride.com',     password: 'Anitha@123',  role: 'SUPPORT_AGENT',      name: 'Anitha Rao',         status: 'approved' },
  { username: 'old.staff',  email: 'old@yellaride.com',        password: 'Old@12345',   role: 'SUPPORT_AGENT',      name: 'Former Employee',    status: 'disabled' }
];

// Used by the login page's "Sample accounts" helper
export const DEMO_ACCOUNTS = SEED_ACCOUNTS;

/* ------------------------------------------------------------------ */
/* Staff storage (browser only for the demo)                           */
/* ------------------------------------------------------------------ */

function loadStaff() {
  try {
    const list = JSON.parse(localStorage.getItem(STAFF_KEY));
    if (Array.isArray(list) && list.length) return list;
  } catch {
    // fall through to the seed list
  }
  return SEED_ACCOUNTS.map((a) => ({ ...a }));
}

function saveStaff(list) {
  localStorage.setItem(STAFF_KEY, JSON.stringify(list));
}

function withoutPassword(account) {
  const safe = { ...account };
  delete safe.password;
  return safe;
}

function countActiveAdmins(list, exceptUsername) {
  return list.filter(
    (u) => u.role === 'ADMIN' && u.status === 'approved' && u.username !== exceptUsername
  ).length;
}

/* ------------------------------------------------------------------ */
/* Staff management (used by the Admin > Permissions page)             */
/* ------------------------------------------------------------------ */

// BACKEND: GET /api/staff
export function listStaff() {
  return loadStaff().map(withoutPassword);
}

// BACKEND: POST /api/staff   (the server hashes the password)
// Returns { ok: true } or { ok: false, error }
export function addStaff({ name, username, email, role, password }) {
  const cleanName = name.trim();
  const cleanUser = username.trim().toLowerCase();
  const cleanEmail = email.trim().toLowerCase();

  if (cleanName.length < 2) return { ok: false, error: 'Enter the full name.' };
  if (!/^[a-z0-9._-]{3,20}$/.test(cleanUser)) {
    return { ok: false, error: 'Username must be 3 to 20 letters, numbers, dots or dashes.' };
  }
  if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) return { ok: false, error: 'Enter a valid email address.' };
  if (!ROLE_LABELS[role]) return { ok: false, error: 'Choose a role.' };
  if (password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };

  const list = loadStaff();
  if (list.some((u) => u.username === cleanUser)) return { ok: false, error: 'That username is already used.' };
  if (list.some((u) => u.email.toLowerCase() === cleanEmail)) return { ok: false, error: 'That email is already used.' };

  list.push({ username: cleanUser, email: cleanEmail, password, role, name: cleanName, status: 'approved' });
  saveStaff(list);
  return { ok: true };
}

// BACKEND: PATCH /api/staff/:username   { role?, status? }
// Returns { ok: true } or { ok: false, error }
export function updateStaff(username, patch) {
  const list = loadStaff();
  const target = list.find((u) => u.username === username);
  if (!target) return { ok: false, error: 'Staff member not found.' };

  const nextRole = patch.role ?? target.role;
  const nextStatus = patch.status ?? target.status;

  const losesAdmin =
    target.role === 'ADMIN' && target.status === 'approved' &&
    (nextRole !== 'ADMIN' || nextStatus !== 'approved');

  if (losesAdmin && countActiveAdmins(list, username) === 0) {
    return { ok: false, error: 'At least one active Admin must remain.' };
  }

  target.role = nextRole;
  target.status = nextStatus;
  saveStaff(list);
  return { ok: true };
}

// BACKEND: POST /api/staff/:username/reset-password. The server emails a reset link instead.
// Returns { ok: true, password } (demo only) or { ok: false, error }
export function resetPassword(username) {
  const list = loadStaff();
  const target = list.find((u) => u.username === username);
  if (!target) return { ok: false, error: 'Staff member not found.' };

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const buf = new Uint32Array(8);
  crypto.getRandomValues(buf);
  const temp = 'Yr@' + Array.from(buf, (n) => chars[n % chars.length]).join('');

  target.password = temp;
  saveStaff(list);
  return { ok: true, password: temp };
}

// Demo only: put the staff list back to the starting accounts
export function resetStaffData() {
  localStorage.removeItem(STAFF_KEY);
}

/* ------------------------------------------------------------------ */
/* Own account (used by the Admin Settings page)                       */
/* ------------------------------------------------------------------ */

// BACKEND: PATCH /api/me   { name, phone }
// Username, email and role are set by an Admin and cannot be changed here.
// Returns { ok: true } or { ok: false, error }
export function updateProfile(username, { name, phone }) {
  const list = loadStaff();
  const target = list.find((u) => u.username === username);
  if (!target) return { ok: false, error: 'Account not found. Please sign in again.' };

  const cleanName = String(name ?? '').trim();
  const cleanPhone = String(phone ?? '').trim();

  if (cleanName.length < 2) return { ok: false, error: 'Enter your full name.' };

  if (cleanPhone) {
    const digits = cleanPhone.replace(/\D/g, '');
    if (!/^[0-9+\-()\s]+$/.test(cleanPhone) || digits.length < 10 || digits.length > 15) {
      return { ok: false, error: 'Enter a valid phone number, for example +91 98765 43210.' };
    }
  }

  target.name = cleanName;
  target.phone = cleanPhone;
  saveStaff(list);
  return { ok: true };
}

// BACKEND: POST /api/me/change-password   { currentPassword, newPassword }
// The server checks the current password against the stored hash.
// Returns { ok: true } or { ok: false, error }
export function changePassword(username, current, next) {
  const list = loadStaff();
  const target = list.find((u) => u.username === username);
  if (!target) return { ok: false, error: 'Account not found. Please sign in again.' };

  if (target.password !== current) return { ok: false, error: 'The current password is not correct.' };
  if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) {
    return { ok: false, error: 'The new password needs at least 8 characters, with a letter and a number.' };
  }
  if (next === current) return { ok: false, error: 'Choose a password different from the current one.' };

  target.password = next;
  saveStaff(list);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

// The current, safe copy of an account, or null if it was removed or disabled.
// App.jsx uses this to sign a person out when an Admin disables them.
export function getSessionAccount(username) {
  const account = loadStaff().find((u) => u.username === username);
  return account && account.status === 'approved' ? withoutPassword(account) : null;
}

export function isAccountActive(username) {
  return Boolean(getSessionAccount(username));
}

/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */

// Step 1: username or email + password + the role the person picked.
// BACKEND: POST /api/auth/login { identifier, password, role }
//   The server must compare a HASHED password (bcrypt or argon2), never plain text,
//   and check the account is active and has that role.
// Returns { ok: true, account } or { ok: false, error }
export async function authenticate(identifier, password, role) {
  const id = identifier.trim().toLowerCase();
  const account = loadStaff().find(
    (u) => (u.username === id || u.email.toLowerCase() === id) && u.password === password
  );

  if (!account) return { ok: false, error: 'Wrong username/email or password.' };

  if (account.status !== 'approved') {
    return { ok: false, error: 'Your account is not active. Please contact your admin.' };
  }
  if (account.role !== role) {
    return { ok: false, error: `This account is not assigned the ${ROLE_LABELS[role]} role. Choose the role your admin gave you.` };
  }

  return { ok: true, account: withoutPassword(account) };
}

// Step 2a: send a one-time code.
// BACKEND: POST /api/auth/send-otp. The server creates the code and emails or texts it.
// With a real backend, return nothing (the code must never come back to the browser).
export async function createOtp(account) {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const code = String(buf[0] % 10 ** OTP_LENGTH).padStart(OTP_LENGTH, '0');

  sessionStorage.setItem(
    OTP_KEY,
    JSON.stringify({ username: account.username, code, expires: Date.now() + OTP_TTL_MS, attempts: 0 })
  );
  return code;
}

// Step 2b: check the code.
// BACKEND: POST /api/auth/verify-otp { username, code }. The server checks expiry and attempts,
// then returns the session token.
// Returns { ok: true } or { ok: false, error }
export async function verifyOtp(username, input) {
  let data;
  try {
    data = JSON.parse(sessionStorage.getItem(OTP_KEY));
  } catch {
    data = null;
  }

  if (!data || data.username !== username) {
    return { ok: false, error: 'No code found. Please request a new one.' };
  }
  if (Date.now() > data.expires) {
    sessionStorage.removeItem(OTP_KEY);
    return { ok: false, error: 'This code has expired. Please request a new one.' };
  }
  if (input !== data.code) {
    data.attempts += 1;
    const left = OTP_MAX_ATTEMPTS - data.attempts;
    if (left <= 0) {
      sessionStorage.removeItem(OTP_KEY);
      return { ok: false, error: 'Too many wrong codes. Please request a new one.' };
    }
    sessionStorage.setItem(OTP_KEY, JSON.stringify(data));
    return { ok: false, error: `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.` };
  }

  sessionStorage.removeItem(OTP_KEY);
  return { ok: true };
}
