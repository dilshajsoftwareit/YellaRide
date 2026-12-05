import { useEffect } from 'react';
import { BackHandler } from 'react-native';

export function useAndroidBackGuard(enabled: boolean, onBlockedPress?: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBlockedPress?.();
      return true;
    });
    return () => sub.remove();
  }, [enabled, onBlockedPress]);
}
