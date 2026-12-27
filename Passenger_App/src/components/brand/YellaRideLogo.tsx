import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LocalizedText as Text } from '../../i18n/Localized';
import { colors } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = { style?: StyleProp<ViewStyle>; onLightBackground?: boolean };

export default function YellaRideLogo({ style, onLightBackground }: Props) {
  return (
    <View style={[styles().brand, style]} accessible accessibilityRole="image" accessibilityLabel="YellaRide logo">
      <Ionicons name="location-sharp" size={30} color="#FFC107" />
      <Text style={[styles().wordmark, onLightBackground && { color: '#0B1F3A' }]}
        allowFontScaling={!onLightBackground} translate={false}>YellaRide</Text>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  wordmark: { color: colors.ink, fontSize: 22, fontWeight: '800', letterSpacing: 0.1 },
}));
