import NetInfo from '@react-native-community/netinfo';
import { isDemoMode } from '../config/policy';

export async function checkNetworkOffline(): Promise<boolean> {
  if (isDemoMode()) return false;
  try {
    const network = await NetInfo.fetch();
    return network.isConnected !== true || network.isInternetReachable === false;
  } catch {
    return true;
  }
}
