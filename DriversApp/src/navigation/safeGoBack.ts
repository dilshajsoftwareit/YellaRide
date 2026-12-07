import { useEffect } from 'react';
import { BackHandler } from 'react-native';

export type BackFallbackTarget =
  | string
  | {
      screen: string;
      params?: Record<string, unknown>;
      replace?: boolean;
    };

type RouteInvoker = (name: string, params?: Record<string, unknown>) => void;

interface NavObjectShape {
  canGoBack: () => boolean;
  goBack: () => void;
  navigate?: RouteInvoker;
  push?: RouteInvoker;
  replace?: RouteInvoker;
  isFocused?: () => boolean;
}

/**
 * Safely navigates back if there is stack history; otherwise navigates/replaces
 * to a predictable fallback screen instead of leaving the user stuck or bouncing to Home.
 */
export function safeGoBack<
  N extends {
    canGoBack: () => boolean;
    goBack: () => void;
  },
>(navigation: N, fallbackRoute?: BackFallbackTarget): boolean {
  if (navigation.canGoBack()) {
    navigation.goBack();
    return true;
  }

  if (!fallbackRoute) {
    return false;
  }

  const navObj = navigation as unknown as NavObjectShape;

  if (typeof fallbackRoute === 'string') {
    if (typeof navObj.replace === 'function') {
      navObj.replace(fallbackRoute);
    } else if (typeof navObj.navigate === 'function') {
      navObj.navigate(fallbackRoute);
    }
    return true;
  }

  if (fallbackRoute.replace && typeof navObj.replace === 'function') {
    navObj.replace(fallbackRoute.screen, fallbackRoute.params);
  } else if (typeof navObj.navigate === 'function') {
    navObj.navigate(fallbackRoute.screen, fallbackRoute.params);
  }
  return true;
}

/**
 * Pushes onto the active native stack when supported so opening an already-visited
 * screen preserves forward history instead of popping existing screens unexpectedly.
 */
export function pushScreen<
  N extends {
    goBack: () => void;
  },
>(navigation: N, name: string, params?: Record<string, unknown>): void {
  const navObj = navigation as unknown as NavObjectShape;
  if (typeof navObj.push === 'function') {
    navObj.push(name, params);
  } else if (typeof navObj.navigate === 'function') {
    navObj.navigate(name, params);
  }
}

/**
 * Ensures Android hardware Back button on a focused stack sub-screen falls back to its
 * section hub (e.g. Account / WalletHome / ExpensesHome) instead of jumping to HomeTab
 * if stack history is empty (such as after deep-link entry).
 */
export function useHardwareBackFallback<
  N extends {
    canGoBack: () => boolean;
    goBack: () => void;
  },
>(
  navigation: N,
  fallbackRoute?: BackFallbackTarget,
  onCustomBack?: () => boolean,
): void {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const navObj = navigation as unknown as NavObjectShape;
      if (typeof navObj.isFocused === 'function' && !navObj.isFocused()) {
        return false;
      }
      if (onCustomBack && onCustomBack()) {
        return true;
      }
      if (navigation.canGoBack()) {
        return false;
      }
      if (!fallbackRoute) {
        return false;
      }
      return safeGoBack(navigation, fallbackRoute);
    });
    return () => sub.remove();
  }, [fallbackRoute, navigation, onCustomBack]);
}
