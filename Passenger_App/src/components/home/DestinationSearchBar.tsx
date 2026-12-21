import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = {
  address: string;
  addressLoading: boolean;
  onEditPickup: () => void;
  onLocate: () => void;
  onSearch: () => void;
  onLater: () => void;
};

export default function DestinationSearchBar({
  address, addressLoading, onEditPickup, onLocate, onSearch, onLater,
}: Props) {
  useAppTheme();
  return (
    <View style={styles().bookingCard}>
      <View style={styles().pickupRow}>
        <View style={styles().routeLine}>
          <View style={styles().pickupDot} />
          <View style={styles().routeDash} />
          <Ionicons name="location" size={17} color="#FFC107" />
        </View>
        <Pressable
          style={styles().pickupText}
          onPress={onEditPickup}
          accessibilityRole="button"
          accessibilityLabel={`Edit pickup location, ${address}`}
        >
          <Text style={styles().pickupLabel}>Pickup Location</Text>
          {addressLoading ? (
            <ActivityIndicator size="small" color={colors.power} />
          ) : (
            <Text style={styles().pickupAddress} numberOfLines={1} translate={false}>
              {address || 'Current Location'}
            </Text>
          )}
        </Pressable>
        <Pressable
          style={styles().locateButton}
          onPress={onLocate}
          accessibilityRole="button"
          accessibilityLabel="Use my current location"
        >
          <Ionicons name="locate-outline" size={22} color={colors.power} />
        </Pressable>
      </View>

      <View style={styles().divider} />

      <View style={styles().destinationRow}>
        <Pressable
          style={styles().searchMain}
          onPress={onSearch}
          accessibilityRole="button"
          accessibilityLabel="Search for a destination"
        >
          <Ionicons name="search" size={22} color={colors.ink} />
          <View style={styles().searchCopy}>
            <Text style={styles().whereLabel}>Where to?</Text>
            <Text style={styles().searchText}>Enter your destination</Text>
          </View>
        </Pressable>
        <Pressable
          style={styles().later}
          onPress={onLater}
          accessibilityRole="button"
          accessibilityLabel="Schedule a ride for later"
        >
          <Ionicons name="calendar-outline" size={18} color={colors.power} />
          <Text style={styles().laterText}>Later</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  bookingCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#0F1A3A',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  pickupRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center' },
  routeLine: { width: 26, alignItems: 'center', justifyContent: 'center', marginRight: spacing.xs },
  pickupDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.power },
  routeDash: { width: 1, height: 11, borderLeftWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
  pickupText: { flex: 1, minHeight: 48, justifyContent: 'center' },
  pickupLabel: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  pickupAddress: { color: colors.ink, fontSize: 14, fontWeight: '700', marginTop: 2 },
  locateButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.powerLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  divider: { height: 1, backgroundColor: colors.divider, marginHorizontal: spacing.xs },
  destinationRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center' },
  searchMain: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingLeft: spacing.xs },
  searchCopy: { flex: 1, marginLeft: spacing.sm },
  whereLabel: { fontSize: 14, fontWeight: '800', color: colors.ink },
  searchText: { fontSize: 12, color: colors.muted, marginTop: 2 },
  later: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.powerLight,
    borderRadius: 24,
    paddingHorizontal: spacing.sm,
    minHeight: 46,
  },
  laterText: { marginLeft: spacing.xs, fontSize: 13, fontWeight: '800', color: colors.ink },
}));
