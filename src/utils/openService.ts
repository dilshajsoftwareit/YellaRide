import { localizedAlert } from '../i18n/Localized';
import type { Service } from '../data/services';

// Name of your destination-search screen in RootNavigator.
// If search does not open, check src/navigation/types.ts and change this one word.
export const SEARCH_ROUTE = 'Search';

export function openService(navigation: any, s: Service) {
  if (!s.available) {
    localizedAlert(s.name, 'This service is not available in your city yet.');
    return;
  }
  if (s.kind === 'ride') {
    navigation.navigate(SEARCH_ROUTE, { vehicleId: s.id, initialField: 'drop' });
  }
  else if (s.kind === 'shared') navigation.navigate('SharedAuto');
  else if (s.kind === 'travel') navigation.navigate('Travel');
  else navigation.navigate('ParcelBooking');
}
