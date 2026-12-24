import { useEffect, useState, type ComponentProps } from 'react';
import { Dimensions, Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from './ThemeProvider';

const images = {
  Male: require('../../assets/backgrounds/male-bg.jpg'),
  Female: require('../../assets/backgrounds/female-bg.jpg'),
};
for (const image of Object.values(images)) {
  const source = Image.resolveAssetSource(image);
  if (source?.uri.startsWith('http')) void Image.prefetch(source.uri).catch(() => false);
}

const lightPages = new Set(['ProfileSetup', 'Login', 'Otp', 'Language', 'Intro', 'Permissions', 'NotificationPermissions', 'RideStreak', 'WelcomeBack']);

export function AppBackground({ routeName }: { routeName: string }) {
  const { wallpaper: selected, dark } = useAppTheme();
  const wallpaper = selected ?? (routeName === 'ProfileSetup' ? 'Male' : null);
  // adjustResize changes the window when the IME opens. Only track the physical display.
  const [screen, setScreen] = useState(() => Dimensions.get('screen'));
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', () => {
      const next = Dimensions.get('screen');
      setScreen(current => current.width === next.width && current.height === next.height ? current : next);
    });
    return () => subscription.remove();
  }, []);

  if (!wallpaper) return null;
  const emergency = routeName === 'SosActive';
  const shade = emergency || routeName === 'Splash' || (dark && !lightPages.has(routeName));
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width: screen.width, height: screen.height },
        emergency ? styles.red : shade ? styles.navy : wallpaper === 'Male' ? styles.blue : styles.pink]}
    >
      <Image
        accessible={false}
        source={images[wallpaper]}
        resizeMode="stretch"
        fadeDuration={0}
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
  image: { width: '100%', height: '100%' },
  pink: { backgroundColor: '#FFEEF6' },
  blue: { backgroundColor: '#E1F5FF' },
  navy: { backgroundColor: '#06172C' },
  red: { backgroundColor: '#A00F17' },
  dim: { opacity: 0.16 },
  clear: { backgroundColor: 'transparent' },
});
