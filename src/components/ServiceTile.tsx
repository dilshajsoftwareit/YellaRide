import {
  LocalizedPressable as Pressable,
  LocalizedText as Text
} from '../i18n/Localized';
import { View, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Service } from '../data/services';
import VehicleIllustration from './VehicleIllustration';
import { colors, radius } from '../theme/colors';
import { themedStyles } from '../theme/runtime';
import { useAppTheme } from '../theme/ThemeProvider';

const BADGE_DEFAULT = '#0057FF';

type Props = {
  service: Service;
  onPress: () => void;
  width?: number | `${number}%`;
};

export default function ServiceTile({ service, onPress, width = '33.33%' }: Props) {
  useAppTheme();
  return (
    <Pressable
      style={[styles().wrap, { width }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={service.name}
    >
      <View style={styles().box}>
        <VehicleIllustration
          name={service.illustration}
          accessibilityLabel={service.name}
          style={styles().image}
        />
        {service.badge ? (
          <View style={[styles().badge, { backgroundColor: service.badgeColor ?? BADGE_DEFAULT }]}>
            <MaterialCommunityIcons name={service.badge} size={14} color="#FFFFFF" />
          </View>
        ) : null}
      </View>
      <Text style={styles().label} numberOfLines={2} translate={false}>
        {service.name}
      </Text>
    </Pressable>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  wrap: { padding: 5, alignItems: 'center' },
  box: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.card,
    backgroundColor: colors.subtleSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.subtleSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { minHeight: 34, marginTop: 6, fontSize: 12, lineHeight: 16, fontWeight: '700', color: colors.ink, textAlign: 'center' },
}));