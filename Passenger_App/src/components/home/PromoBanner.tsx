import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LocalizedPressable as Pressable } from '../../i18n/Localized';
import { spacing } from '../../theme/colors';

type Props = {
  onInvite: () => void;
  onDismiss: () => void;
};

// The banner picture is 1200 x 480 (ratio 2.5). The "Invite now" button is
// part of the picture, so a see-through tap area sits on top of it.
export default function PromoBanner({ onInvite, onDismiss }: Props) {
  return (
    <View style={styles.wrap}>
      <Image
        source={require('../../../assets/promo/invite-banner.png')}
        style={styles.image}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <Pressable
        style={styles.inviteArea}
        onPress={onInvite}
        accessibilityRole="button"
        accessibilityLabel="Invite now"
      />
      <Pressable
        style={styles.close}
        onPress={onDismiss}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Dismiss invite banner"
      >
        <Ionicons name="close" size={16} color="#ffffff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    aspectRatio: 2.5,
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  image: { width: '100%', height: '100%' },
  // Covers the "Invite now" button in the picture.
  inviteArea: {
    position: 'absolute',
    left: '4%',
    top: '68%',
    width: '26%',
    height: '20%',
  },
  close: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});