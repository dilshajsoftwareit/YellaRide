import { getProfile as getCurrent, saveProfile as saveCurrent } from './userProfile';
 
// Mock server. Later this file will call the Java API (PUT /users/me).
export type Profile = { name: string; email: string; gender: string };
 
export async function saveProfile(profile: Profile) {
  await saveCurrent(profile);
  return { success: true };
}
 
// Returns null until the user has completed Profile Setup.
export async function getProfile(): Promise<Profile | null> {
  const p = await getCurrent();
  return p.name ? { name: p.name, email: p.email, gender: p.gender } : null;
}