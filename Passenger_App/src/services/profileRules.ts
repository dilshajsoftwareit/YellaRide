export const genderOptions = ['Female', 'Male', 'Prefer not to say'] as const;

type IdentityFields = { name?: string; gender?: string };

export function normalizeName(value: string) {
  return value.trim().replace(/ +/g, ' ');
}

export function isValidName(value: string) {
  const name = normalizeName(value);
  const length = Array.from(name).length;
  // Combining marks include vowel signs and viramas in Indian scripts.
  return length >= 2 && length <= 50 && /\p{L}/u.test(name) &&
    /^(?:\p{L}\p{M}*|[ .'\u2019-])+$/u.test(name);
}

export function nameInitial(value: string) {
  return value.match(/\p{L}\p{M}*/u)?.[0].toUpperCase() ?? '';
}

export function checkIdentityUpdate(saved: IdentityFields, patch: IdentityFields) {
  if (saved.gender && patch.gender !== undefined && patch.gender !== saved.gender) {
    throw new Error('Contact support to change your gender');
  }
  if (patch.name !== undefined) {
    if (typeof patch.name !== 'string' || !isValidName(patch.name)) throw new Error('Invalid name');
    patch.name = normalizeName(patch.name);
  }
  // A legacy value may be echoed unchanged by older clients.
  if (patch.gender !== undefined && patch.gender !== '' && patch.gender !== saved.gender &&
      !genderOptions.some(g => g === patch.gender)) {
    throw new Error('Invalid gender');
  }
}
