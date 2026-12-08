import {
  LocalizedPressable as Pressable,
  LocalizedText as Text
} from '../i18n/Localized';
import { View, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Service } from '../data/services';
import { colors, radius } from '../theme/colors';
import { themedStyles } from '../theme/runtime';
import { useAppTheme } from '../theme/ThemeProvider';

// Some icon colours are too dark on a dark card, so dark theme uses lighter ones.
const DARK_TINT: Record<string, string> = {
  '#4B5568': '#C3CCDA', // Bike
  '#8A94A6': '#C9D1DE', // Travel
};
const BADGE_DEFAULT = '#0057FF';
const BADGE_OFF = '#6B7790';

type Props = {
  service: Service;
  onPress: () => void;
  width?: number | `${number}%`;
};

export default function ServiceTile({ service, onPress, width = '33.33%' }: Props) {
  useAppTheme();
  const off = !service.available;
  const dark = colors.scheme === 'dark';
  const tint = dark ? DARK_TINT[service.tint] ?? service.tint : service.tint;
  return (
    <Pressable style={[styles().wrap, { width }]} onPress={onPress}>
      <View style={[styles().box, off && styles().boxOff]}>
        <MaterialCommunityIcons name={service.icon} size={52} color={off ? colors.muted : tint} />
        {service.badge ? (
          <View style={[styles().badge, { backgroundColor: off ? BADGE_OFF : service.badgeColor ?? BADGE_DEFAULT }]}>
            <MaterialCommunityIcons name={service.badge} size={14} color="#FFFFFF" />
          </View>
        ) : null}
        {off && (
          <View style={styles().soon}>
            <Text style={styles().soonText}>Soon</Text>
          </View>
        )}
      </View>
      <Text style={[styles().label, off && { color: colors.muted }]} numberOfLines={2} translate={false}>
        {service.name}
      </Text>
    </Pressable>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  wrap: { padding: 6, alignItems: 'center' },
  box: {
    width: '100%',
    aspectRatio: 1.3,
    borderRadius: radius.card,
    backgroundColor: colors.subtleSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOff: { backgroundColor: colors.subtleSurface },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.subtleSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soon: {
    position: 'absolute',
    bottom: 6,
    backgroundColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  soonText: { fontSize: 10, fontWeight: '700', color: colors.muted },
  label: { marginTop: 8, fontSize: 14, fontWeight: '700', color: colors.ink, textAlign: 'center' },
}));