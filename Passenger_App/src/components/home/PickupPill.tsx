import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  LocalizedText as Text
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = { address: string; loading: boolean; error: boolean; style?: StyleProp<ViewStyle> };

export default function PickupPill({ address, loading, error, style }: Props) {
  useAppTheme();
  return (
    <View style={[styles().pill, style]} accessibilityLabel={loading ? 'Loading pickup address' : address}>
      {loading ? (
        <ActivityIndicator size="small" color={colors.success} />
      ) : error ? (
        <Ionicons name="cloud-offline-outline" size={17} color={colors.danger} />
      ) : (
        <View style={styles().dot} />
      )}
      {loading ? (
        <View style={styles().skeleton} />
      ) : (
        <Text style={[styles().text, error && styles().errorText]} numberOfLines={1} translate={false}>
          {address}
        </Text>
      )}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  pill: {
    position: 'absolute', alignSelf: 'center', maxWidth: '92%', minHeight: 44,
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
    borderRadius: 24, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    elevation: 5, shadowColor: '#000000', shadowOpacity: 0.16, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success, marginRight: spacing.sm },
  skeleton: { width: 190, height: 12, borderRadius: 6, backgroundColor: colors.border, marginLeft: spacing.sm },
  text: { flexShrink: 1, marginLeft: spacing.sm, fontSize: 14, color: colors.ink },
  errorText: { color: colors.muted },
}));
