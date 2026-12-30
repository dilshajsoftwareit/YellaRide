import { useCallback, useSyncExternalStore } from 'react';
import { Keyboard, Platform } from 'react-native';

export function useAndroidKeyboard(active = true) {
  const enabled = active && Platform.OS === 'android';
  const subscribe = useCallback((onStoreChange: () => void) => {
    if (!enabled) return () => {};
    const show = Keyboard.addListener('keyboardDidShow', onStoreChange);
    const hide = Keyboard.addListener('keyboardDidHide', onStoreChange);
    return () => {
      show.remove();
      hide.remove();
    };
  }, [enabled]);
  const getSnapshot = useCallback(() => enabled && Keyboard.isVisible(), [enabled]);
  return useSyncExternalStore(subscribe, getSnapshot);
}
