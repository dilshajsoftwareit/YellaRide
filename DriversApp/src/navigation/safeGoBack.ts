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
  getState?: () => { type?: string; index?: number; routeNames?: readonly string[]; routes?: readonly { name: string }[] };
  getParent?: () => NavObjectShape | undefined;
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
  const navObj = navigation as unknown as NavObjectShape;
  if (navigation.canGoBack() && !preferLocalFallback(navObj, fallbackRoute)) {
    navigation.goBack();
    return true;
  }

  if (!fallbackRoute) {
    return false;
  }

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
      if (navigation.canGoBack() && !preferLocalFallback(navObj, fallbackRoute)) {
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

/** Parent tabs can report canGoBack even when this native stack has no history. */
function preferLocalFallback(navigation: NavObjectShape, fallback?: BackFallbackTarget): boolean {
  const state = navigation.getState?.();
  const name = typeof fallback === 'string' ? fallback : fallback?.screen;
  return Boolean(name && state?.type === 'stack' && state.index === 0 &&
    state.routeNames?.includes(name) && state.routes?.[0]?.name !== name);
}

/** Preserve Wallet -> KYC history inside Account; legacy wallet entry points still work. */
export function openAccountDocuments(navigation: { goBack: () => void }): void {
  const nav = navigation as unknown as NavObjectShape;
  if (nav.getState?.().routeNames?.includes('MyDocuments')) {
    pushScreen(navigation, 'MyDocuments');
  } else {
    nav.getParent?.()?.navigate?.('AccountTab', { screen: 'MyDocuments', initial: false });
  }
}
