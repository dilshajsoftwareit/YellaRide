import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock. Later the backend issues the PIN and a signed QR token with the ride.

// A 4-digit PIN that stays the same for this user across rides.
export async function getPickupPin(): Promise<string> {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  const key = 'pickupPin:' + phone;
  const saved = await AsyncStorage.getItem(key);
  if (saved) return saved;
  const pin = String(Math.floor(1000 + Math.random() * 9000));
  await AsyncStorage.setItem(key, pin);
  return pin;
}

// Text that the QR code holds. The driver app scans it and checks it with the server.
// The PIN is not inside it, so a photo of the QR does not reveal the PIN.
export function makeRideQr(rideId: string): string {
  const token = Math.random().toString(36).slice(2, 10);
  return 'yellaride://pickup?ride=' + encodeURIComponent(rideId) + '&t=' + token;
}