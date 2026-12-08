import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';
import type { NoteTarget } from '../services/notifications';

// One shared reference to the navigator, so any file can open a screen.
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

// Opens the screen a notification points to. It never throws.
export function openTarget(target: NoteTarget): void {
  try {
    if (!navigationRef.isReady()) {
      console.log('[notification] navigator not ready, target:', target.type);
      return;
    }
    const nav = navigationRef as any;
    console.log('[notification] opening:', target.type);
    switch (target.type) {
      case 'book': nav.navigate('Search'); break;
      case 'refer': nav.navigate('ReferEarn'); break;
      case 'rewards': nav.navigate('MyRewards'); break;
      case 'contacts': nav.navigate('EmergencyContacts'); break;
      case 'upcoming': nav.navigate('MyRides', { tab: 'upcoming' }); break;
      case 'profile': nav.navigate('EditProfile'); break;
      case 'wallet': nav.navigate('Wallet'); break;
      case 'coins': nav.navigate('YellaCoins'); break;
      case 'ride': nav.navigate('RideDetails', { id: target.id }); break;
      default: break; // 'none' only marks the item as read
    }
  } catch (e) {
    console.log('[notification] could not open screen:', e);
  }
}