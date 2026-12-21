import { useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { FamousPlace } from '../../data/famousPlaces';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = {
  place: FamousPlace;
  width: number;
  distanceKm: number;
  favourite: boolean;
  onPress: () => void;
  onToggleFavourite: () => void;
};

const PLACE_ICONS: Record<FamousPlace['category'], keyof typeof Ionicons.glyphMap> = {
  transport: 'bus',
  beach: 'water',
  park: 'leaf',
  temple: 'business',
};

export default function PlaceCarouselCard({
  place, width, distanceKm, favourite, onPress, onToggleFavourite,
}: Props) {
  useAppTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const [scale] = useState(() => new Animated.Value(1));
  const pressCard = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.97, duration: 70, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 90, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (finished) onPress();
    });
  };

  return (
    <Animated.View style={{ width: width + 12, transform: [{ scale }] }}>
      <View style={[styles().card, { width }]}>
        <Pressable
          onPress={pressCard}
          accessibilityRole="button"
          accessibilityLabel={`Choose ${place.name} as destination, ${distanceKm.toFixed(1)} kilometres away`}
        >
          <View style={styles().imageArea}>
            {!imageFailed ? (
              <Image
                source={place.image}
                style={styles().image}
                resizeMode="cover"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <View style={styles().imageFallback}>
                <Ionicons name={PLACE_ICONS[place.category]} size={56} color={colors.power} />
              </View>
            )}
          </View>
          <View style={styles().details}>
            <Text style={styles().title} numberOfLines={2} translate={false}>{place.name}</Text>
            <Text style={styles().subtitle} numberOfLines={1} translate={false}>{place.subtitle}</Text>
            <View style={styles().distanceRow}>
              <Ionicons name="location-outline" size={13} color={colors.muted} />
              <Text style={styles().distance} translate={false}>{distanceKm.toFixed(1)} km</Text>
            </View>
          </View>
        </Pressable>
        <Pressable
          style={styles().favourite}
          onPress={onToggleFavourite}
          accessibilityRole="button"
          accessibilityLabel={favourite ? `Remove ${place.name} from favourites` : `Add ${place.name} to favourites`}
          accessibilityState={{ selected: favourite }}
          hitSlop={6}
        >
          <Ionicons
            name={favourite ? 'heart' : 'heart-outline'}
            size={20}
            color={favourite ? colors.danger : colors.ink}
          />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  card: {
    borderRadius: radius.card, borderWidth: 1.5,
    borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden',
  },
  favourite: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  imageArea: {
    width: '100%', aspectRatio: 16 / 10, backgroundColor: colors.powerLight,
  },
  image: { width: '100%', height: '100%' },
  imageFallback: {
    flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.powerLight,
  },
  details: {
    paddingHorizontal: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.sm,
  },
  title: {
    minHeight: 36, fontSize: 14, lineHeight: 18, fontWeight: '800', color: colors.ink,
  },
  subtitle: { marginTop: 2, fontSize: 12, lineHeight: 16, color: colors.muted },
  distanceRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 2 },
  distance: { fontSize: 11, color: colors.muted },
}));
