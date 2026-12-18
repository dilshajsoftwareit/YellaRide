import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LocalizedPressable as Pressable, LocalizedText as Text } from '../../i18n/Localized';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors, radius, spacing, shadows } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = {
  title?: string;
  onBack?: () => void;
  onNotifications?: () => void;
  onSupport?: () => void;
  unreadCount?: number;
  style?: StyleProp<ViewStyle>;
};

export default function AppHeader({
  title,
  onBack,
  onNotifications,
  onSupport,
  unreadCount = 0,
  style,
}: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles().container, { top: insets.top + spacing.sm }, style]}>
      {onBack ? (
        <Pressable
          style={styles().action}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
      ) : (
        <View style={styles().logo}>
          <View style={styles().logoPin}>
            <Ionicons name="location" size={18} color={colors.accent} />
          </View>
          <Text style={styles().logoText}>YellaRide</Text>
        </View>
      )}

      {title ? <Text style={styles().title}>{title}</Text> : null}

      <View style={styles().actions}>
        {onSupport ? (
          <Pressable
            style={styles().action}
            onPress={onSupport}
            accessibilityRole="button"
            accessibilityLabel="Contact support"
          >
            <Ionicons name="headset-outline" size={22} color={colors.ink} />
          </Pressable>
        ) : null}
        {onNotifications ? (
          <Pressable
            style={styles().action}
            onPress={onNotifications}
            accessibilityRole="button"
            accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          >
            <Ionicons name="notifications-outline" size={22} color={colors.ink} />
            {unreadCount > 0 ? (
              <View style={styles().badge}>
                <Text style={styles().badgeText} translate={false}>
                  {unreadCount > 9 ? '9+' : String(unreadCount)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  logo: { flexDirection: 'row', alignItems: 'center' },
  logoPin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { marginLeft: spacing.xs, color: colors.ink, fontSize: 17, fontWeight: '800' },
  title: { flex: 1, textAlign: 'center', color: colors.ink, fontSize: 20, fontWeight: '800' },
  actions: { marginLeft: 'auto', flexDirection: 'row', gap: spacing.xs },
  action: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.floating,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 21,
    height: 21,
    borderRadius: 11,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.danger,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '800' },
}));