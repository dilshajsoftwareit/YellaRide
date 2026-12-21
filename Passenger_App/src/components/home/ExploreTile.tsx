import { StyleSheet, View } from 'react-native';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { Service } from '../../data/services';
import VehicleIllustration from '../VehicleIllustration';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = { service: Service; width: number; onPress: () => void };

export default function ExploreTile({ service, width, onPress }: Props) {
  useAppTheme();
  return (
    <Pressable
      style={[styles().tile, { width }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={service.name}
    >
      <View style={styles().iconBox}>
        <VehicleIllustration
          name={service.illustration}
          accessibilityLabel={service.name}
          style={styles().image}
        />
      </View>
      <Text style={styles().label} numberOfLines={2} translate={false}>{service.name}</Text>
    </Pressable>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  tile: { alignItems: 'center' },
  iconBox: {
    width: '100%', aspectRatio: 1, borderRadius: radius.card, alignItems: 'center',
    justifyContent: 'center', backgroundColor: colors.subtleSurface,
  },
  image: { width: '100%', height: '100%' },
  label: {
    height: 36, marginTop: spacing.xs, fontSize: 12, lineHeight: 16,
    fontWeight: '700', color: colors.ink, textAlign: 'center',
  },
}));
