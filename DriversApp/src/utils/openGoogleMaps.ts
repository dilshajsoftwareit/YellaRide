import { Linking, Platform } from 'react-native';

/** Open navigation to the current ride leg, without changing ride state. */
export async function openGoogleMaps(destination: { latitude: number; longitude: number }): Promise<void> {
  const { latitude, longitude } = destination;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    throw new Error('Invalid navigation destination');
  }
  const coordinates = `${latitude},${longitude}`;
  if (Platform.OS === 'android') {
    try {
      await Linking.openURL(`google.navigation:q=${coordinates}&mode=d`);
      return;
    } catch {
      // Google Maps may not be installed; use the universal directions URL.
    }
  }
  await Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coordinates)}&travelmode=driving&dir_action=navigate`);
}
