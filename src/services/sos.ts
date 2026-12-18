import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { Linking, Share } from 'react-native';
import { translateCurrent } from '../i18n/LanguageProvider';

export type Coords = { latitude: number; longitude: number };

export function mapLink(latitude: number, longitude: number): string {
  return 'https://www.google.com/maps/search/?api=1&query=' + latitude + ',' + longitude;
}

export function timeNow(): string {
  const d = new Date();
  const h = d.getHours() % 12 || 12;
  const m = d.getMinutes();
  return h + ':' + (m < 10 ? '0' : '') + m + (d.getHours() >= 12 ? ' pm' : ' am');
}

// The phone's current position, or null if it is not available.
export async function getLocationNow(): Promise<Coords | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    // Wait up to 8 seconds for a fresh position, then use a recent one.
    const fresh = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
    ]);
    const pos = fresh ?? (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }));
    return pos ? { latitude: pos.coords.latitude, longitude: pos.coords.longitude } : null;
  } catch (e) {
    return null;
  }
}

export type SosTrip = { driverName: string; vehicle: string; plate: string; destination: string };

export function buildSosMessage(a: { name: string; coords: Coords | null; trip?: SosTrip }): string {
  const lines = [translateCurrent('SOS! ') + (a.name || translateCurrent('Someone')) + translateCurrent(' needs help right now (YellaRide emergency alert).')];
  if (a.coords) {
    lines.push(translateCurrent('Live location (') + timeNow() + '): ' + mapLink(a.coords.latitude, a.coords.longitude));
  } else {
    lines.push(translateCurrent('Location is not available. Please call now.'));
  }
  if (a.trip) {
    lines.push(translateCurrent('Driver: ') + a.trip.driverName);
    lines.push(translateCurrent('Vehicle: ') + a.trip.vehicle + ', ' + a.trip.plate);
    lines.push(translateCurrent('Going to: ') + a.trip.destination);
  }
  lines.push(translateCurrent('Please call or find this person now. If you cannot reach them, call 112.'));
  return lines.join('\n');
}

// Demo: opens the SMS app with all contacts filled in. Later: POST /sos sends it from the server.
export async function sendSosSms(phones: string[], text: string): Promise<'sent' | 'cancelled'> {
  try {
    if (phones.length > 0 && (await SMS.isAvailableAsync())) {
      const res = await SMS.sendSMSAsync(phones.map((p) => '+91' + p), text);
      return res.result === 'cancelled' ? 'cancelled' : 'sent';
    }
    // No contacts, or no SMS on this phone: use the share sheet so the alert is not lost.
    const res = await Share.share({ message: text });
    return res.action === Share.dismissedAction ? 'cancelled' : 'sent';
  } catch (e) {
    return 'cancelled';
  }
}

export function openWhatsApp(phone: string, text: string) {
  return Linking.openURL('https://wa.me/91' + phone + '?text=' + encodeURIComponent(text));
}

export async function callEmergency(): Promise<boolean> {
  try {
    await Linking.openURL('tel:112');
    return true;
  } catch (e) {
    return false;
  }
}
