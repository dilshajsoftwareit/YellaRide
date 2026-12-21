import { LocalizedText as Text } from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { riderDetails, type Parcel } from '../services/parcels';
import { colors, spacing } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

type Props = {
  parcel: Parcel;
  fare: number; // the amount shown in the parcel line
};

// The rider's details: name, rating, vehicle type and brand, and the number plate.
// The parcel line (type, weight, fare) sits below, so it is not lost.
export default function ParcelRiderCard({ parcel, fare }: Props) {
  useAppTheme();
  const r = riderDetails(parcel);
  return (
    <View style={styles().wrap}>
      <View style={styles().row}>
        <View style={styles().avatar}>
          <Text style={styles().avatarText} translate={false}>{r.name.charAt(0)}</Text>
        </View>
        <View style={styles().info}>
          <Text style={styles().name} numberOfLines={1} translate={false}>{r.name}</Text>
          <View style={styles().ratingRow}>
            <Ionicons name="star" size={14} color="#F5B301" />
            <Text style={styles().muted} translate={false}> {r.rating.toFixed(1)} {'\u00B7'} {r.trips} trips</Text>
          </View>
        </View>
        <View style={styles().vehicleBox}>
          <Text style={styles().plate} translate={false}>{r.plate}</Text>
          <Text style={styles().muted} numberOfLines={1} translate={false}>{r.vehicleType} {'\u00B7'} {r.vehicleBrand}</Text>
        </View>
      </View>
      <View style={styles().parcelRow}>
        <Ionicons name="cube-outline" size={16} color={colors.muted} />
        <Text style={styles().parcelText} translate={false}>
          {parcel.type} {'\u00B7'} {parcel.weightLabel} {'\u00B7'} {'\u20B9'}{fare}
        </Text>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  wrap: {
    marginTop: spacing.md, padding: spacing.sm, borderRadius: 22, borderWidth: 1,
    backgroundColor: colors.scheme === 'dark' ? colors.background : 'transparent',
    borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  avatarText: { fontSize: 18, fontWeight: '700', color: colors.power },
  info: { flex: 1, marginLeft: spacing.sm },
  name: { fontSize: 15, fontWeight: '700', color: colors.ink },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
  vehicleBox: { alignItems: 'flex-end', marginLeft: spacing.sm, maxWidth: '48%' },
  plate: { fontSize: 15, fontWeight: '800', color: colors.ink },
  parcelRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  parcelText: { marginLeft: 6, fontSize: 12, color: colors.muted },
}));