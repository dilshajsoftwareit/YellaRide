export const genderOptions = ['Female', 'Male', 'Other', 'Prefer not to say'] as const;

type IdentityFields = { name?: string; gender?: string };

export function checkIdentityUpdate(saved: IdentityFields, patch: IdentityFields) {
  for (const key of ['name', 'gender'] as const) {
    if (saved[key] && patch[key] !== undefined && patch[key] !== saved[key]) {
      throw new Error('Contact support to change your ' + key);
    }
  }
  if (patch.name !== undefined && (typeof patch.name !== 'string' || patch.name.trim().length < 2)) {
    throw new Error('Invalid name');
  }
  if (patch.gender !== undefined && patch.gender !== '' && !genderOptions.some(g => g === patch.gender)) {
    throw new Error('Invalid gender');
  }
}
