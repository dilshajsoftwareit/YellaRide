import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Thin, fail-safe wrapper over expo-haptics (already a dependency).
 * Every call is fire-and-forget and never throws, so it is safe inside
 * press handlers on critical ride actions.
 */
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

function run(fn: () => Promise<void>) {
  if (!supported) return;
  fn().catch(() => {
    /* device without haptics — ignore */
  });
}

export const haptics = {
  /** Light tick — tabs, toggles, chips, segmented controls. */
  selection: () => run(() => Haptics.selectionAsync()),
  /** Standard button tap. */
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Weightier tap — accept ride, go online, start/end trip. */
  press: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
} as const;
