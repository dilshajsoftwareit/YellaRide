import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { navigationRef } from '../navigation/navigationRef';
import { subscribeNotifications, type AppNotification } from '../services/notifications';
import { colors, spacing, radius } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

const SHOW_MS = 4500; // how long the pop-up stays
const HIDDEN_Y = -220;

// A pop-up that slides down from the top on any screen when a new notification arrives.
// Tapping it opens the Notifications screen, where the item is already saved.
export default function NotificationBanner() {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState<AppNotification | null>(null);
  const [slide] = useState(() => new Animated.Value(HIDDEN_Y));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    Animated.timing(slide, { toValue: HIDDEN_Y, duration: 220, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setNote(null);
    });
  }, [slide]);

  useEffect(() => {
    return subscribeNotifications((event) => {
      const added = event.added;
      if (!added) return;
      // The Notifications screen already shows new items live, so no pop-up there.
      const current = navigationRef.isReady() ? navigationRef.getCurrentRoute() : undefined;
      if (current?.name === 'Notifications') return;
      if (timer.current) clearTimeout(timer.current);
      setNote(added);
      slide.setValue(HIDDEN_Y);
      Animated.timing(slide, { toValue: 0, duration: 260, useNativeDriver: true }).start();
      timer.current = setTimeout(hide, SHOW_MS);
    });
  }, [hide, slide]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // Tap: close the pop-up and open the Notifications screen.
  const onPress = () => {
    hide();
    try {
      if (navigationRef.isReady()) {
        (navigationRef as any).navigate('Notifications');
      } else {
        console.log('[notification] navigator not ready');
      }
    } catch (e) {
      console.log('[notification] could not open Notifications:', e);
    }
  };

  if (!note) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles().wrap, { top: insets.top + 8, transform: [{ translateY: slide }] }]}
    >
      <Pressable style={styles().card} onPress={onPress} accessibilityRole="alert">
        <View style={styles().icon}>
          <Ionicons name="notifications" size={20} color={colors.power} />
        </View>
        <View style={styles().text}>
          <Text style={styles().title} numberOfLines={1}>{note.title}</Text>
          <Text style={styles().body} numberOfLines={2}>{note.body}</Text>
        </View>
        <Pressable hitSlop={12} onPress={hide} accessibilityLabel="Dismiss notification">
          <Ionicons name="close" size={20} color={colors.muted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, zIndex: 999, elevation: 30 },
  card: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.sm,
    borderRadius: radius.card, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, elevation: 12,
  },
  icon: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center',
  },
  text: { flex: 1, marginHorizontal: spacing.sm },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink },
  body: { fontSize: 13, color: colors.muted, marginTop: 2 },
}));