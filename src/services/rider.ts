import AsyncStorage from '@react-native-async-storage/async-storage';

export type Rider = { id: string; name: string; phone: string };

const SELECTED = 'bookingRider';
const SAVED = 'savedRiders';

// Phone storage for now. Later: GET and POST /users/me/riders.
export async function getBookingRider(): Promise<Rider | null> {
  try {
    const v = await AsyncStorage.getItem(SELECTED);
    return v ? (JSON.parse(v) as Rider) : null;
  } catch (e) {
    return null;
  }
}

export async function setBookingRider(r: Rider | null): Promise<void> {
  if (r) await AsyncStorage.setItem(SELECTED, JSON.stringify(r));
  else await AsyncStorage.removeItem(SELECTED);
}

export async function getSavedRiders(): Promise<Rider[]> {
  try {
    const v = await AsyncStorage.getItem(SAVED);
    return v ? (JSON.parse(v) as Rider[]) : [];
  } catch (e) {
    return [];
  }
}

export async function saveRiders(list: Rider[]): Promise<void> {
  await AsyncStorage.setItem(SAVED, JSON.stringify(list));
}