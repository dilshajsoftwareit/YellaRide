import { useEffect, useState, type ComponentProps } from 'react';
import { Dimensions, Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from './ThemeProvider';

const images = {
  'Prefer not to say': require('../../assets/backgrounds/lavender-wave.jpg'),
  Male: require('../../assets/backgrounds/male-bg.jpg'),
  Female: require('../../assets/backgrounds/female-bg.jpg'),
};
for (const image of Object.values(images)) {
  const source = Image.resolveAssetSource(image);
  if (source?.uri.startsWith('http')) void Image.prefetch(source.uri).catch(() => false);
}

export const profilePages = new Set(['ReferEarn', 'YellaGames', 'YellaGame', 'Notifications', 'RewardProgress']);
const lightPages = new Set([...profilePages, 'ProfileSetup', 'Login', 'Otp', 'Language', 'Intro', 'Permissions', 'NotificationPermissions', 'WelcomeBack']);

const beforeSetup = new Set(['Splash', 'Language', 'Intro', 'Login', 'Otp', 'WelcomeBack', 'ProfileSetup']);

export function ThemedBackground({ routeName = '', topRadius = 0, onReady }: { routeName?: string; topRadius?: number; onReady?: () => void }) {
  const { wallpaper, dark } = useAppTheme();
  const splash = routeName === 'Splash';
  // adjustResize changes the window when the IME opens. Only track the physical display.
  const [screen, setScreen] = useState(() => Dimensions.get('screen'));
  useEffect(() => {
    if (!routeName) return;
    const subscription = Dimensions.addEventListener('change', () => {
      const next = Dimensions.get('screen');
      setScreen(current => current.width === next.width && current.height === next.height ? current : next);
    });
    return () => subscription.remove();
  }, [routeName]);

  const emergency = routeName === 'SosActive';
  const shade = emergency || (!splash && dark && !lightPages.has(routeName));
  // Sheets keep their existing dark surfaces. Screen backgrounds retain the dimmed wave.
  if (!routeName && dark) return null;
  const original = beforeSetup.has(routeName) || emergency || dark;
  const image = original && wallpaper === 'Prefer not to say' ? 'Male' : wallpaper;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.clip, routeName ? { width: screen.width, height: screen.height } : { borderTopLeftRadius: topRadius, borderTopRightRadius: topRadius },
        splash ? styles.splash : emergency ? styles.red : shade ? styles.navy : image === 'Female' ? styles.pink : image === 'Male' ? styles.blue : styles.lavender]}
    >
      <Image
        accessible={false}
        key={profilePages.has(routeName) ? wallpaper : undefined}
        source={images[image]}
        resizeMode={beforeSetup.has(routeName) ? "stretch" : "cover"}
        fadeDuration={0}
        onLoadEnd={onReady}
        style={[StyleSheet.absoluteFill, styles.image, shade && styles.dim]}
      />
    </View>
  );
}

export function usePageStyle() {
  return useAppTheme().waves ? styles.clear : undefined;
}

export function PageGradient(props: ComponentProps<typeof LinearGradient>) {
  const clear = usePageStyle();
  return (
    <LinearGradient
      {...props}
      style={[props.style, clear]}
      colors={clear ? ['transparent', 'transparent'] : props.colors}
      locations={clear ? undefined : props.locations}
    />
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  lavender: { backgroundColor: '#F3F3FC' },
  image: { width: '100%', height: '100%' },
  splash: { backgroundColor: '#FDFEFF' },
  pink: { backgroundColor: '#FFEEF6' },
  blue: { backgroundColor: '#E1F5FF' },
  navy: { backgroundColor: '#06172C' },
  red: { backgroundColor: '#A00F17' },
  dim: { opacity: 0.16 },
  clear: { backgroundColor: 'transparent' },
});
