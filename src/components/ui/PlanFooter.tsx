import { Image, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors } from '../../theme/colors';

const FOOTER = require('../../../assets/plan/footer-wave.png');
const FOOTER_DARK = require('../../../assets/plan/footer-wave-dark.png'); // same picture, sky matched to the dark page
export const FOOTER_HEIGHT_RATIO = 0.38; // footer height as a share of screen width

// Footer picture for the bottom of a screen. Dark theme uses its own picture,
// so the sky blends into the page instead of showing as a white box.
export default function PlanFooter({ style }: { style?: StyleProp<ViewStyle> }) {
  useAppTheme();
  const { width } = useWindowDimensions();
  const height = Math.round(width * FOOTER_HEIGHT_RATIO);

  return (
    <View style={[{ width, height }, style]} pointerEvents="none">
      <Image source={colors.scheme === 'dark' ? FOOTER_DARK : FOOTER} style={{ width, height }} resizeMode="stretch" />
    </View>
  );
}