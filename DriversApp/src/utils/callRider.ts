import * as Linking from 'expo-linking';

/** Opens the phone's own dial pad with the rider's number filled in. */
export function callRider(
  phone: string | null | undefined,
  showToast: (message: string, tone: 'warning') => void,
): void {
  const number = String(phone ?? '').replace(/[^\d+]/g, '');
  if (!number) {
    showToast('Rider phone number is not available.', 'warning');
    return;
  }
  void Linking.openURL(`tel:${number}`).catch(() =>
    showToast('Could not open the phone dialer.', 'warning'),
  );
}
