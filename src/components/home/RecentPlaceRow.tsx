import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { Place } from '../../data/places';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = {
  place: Place;
  favourite: boolean;
  onPress: () => void;
  onToggleFavourite: () => void;
  showDivider: boolean;
};

export default function RecentPlaceRow({
  place, favourite, onPress, onToggleFavourite, showDivider,
}: Props) {
  useAppTheme();
  return (
    <Pressable style={[styles().row, showDivider && styles().divider]} onPress={onPress}>
      <Ionicons name="time-outline" size={22} color={colors.muted} style={styles().clock} />
      <View style={styles().placeText}>
        <Text style={styles().name} numberOfLines={1} translate={false}>{place.name}</Text>
        <Text style={styles().address} numberOfLines={1} translate={false}>{place.address}</Text>
      </View>
      <Pressable
        hitSlop={12}
        onPress={onToggleFavourite}
        accessibilityRole="button"
        accessibilityLabel={favourite ? `Remove ${place.name} from favourites` : `Add ${place.name} to favourites`}
      >
        <Ionicons name={favourite ? 'heart' : 'heart-outline'} size={23} color={favourite ? colors.danger : colors.muted} />
      </Pressable>
    </Pressable>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  row: { minHeight: 66, flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  divider: { borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: colors.border },
  clock: { width: 36, textAlign: 'center' },
  placeText: { flex: 1, marginHorizontal: spacing.sm },
  name: { fontSize: 15, fontWeight: '800', color: colors.ink },
  address: { fontSize: 12, color: colors.muted, marginTop: 2 },
}));
