import type { ComponentProps } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from './ThemeProvider';

const images = {
  'bg_female.jpeg': require('../../assets/backgrounds/female-bg.jpg'),
  'bg_male.jpeg': require('../../assets/backgrounds/male-bg.jpg'),
  'bg_other.jpeg': require('../../assets/backgrounds/lavender-wave.jpg'),
};

for (const image of Object.values(images)) {
  const uri = Image.resolveAssetSource(image)?.uri;
  if (uri?.startsWith('http')) void Image.prefetch(uri).catch(() => false);
}

export function ThemedBackground({ routeName, topRadius = 0 }: { routeName?: string; topRadius?: number }) {
  const { profileTheme: theme } = useAppTheme();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip,
      !routeName && { borderTopLeftRadius: topRadius, borderTopRightRadius: topRadius }]}>
      {theme.background && (
        <LinearGradient colors={[theme.backgroundTop, theme.wash, '#FFFFFF', theme.wash, theme.backgroundEnd]}
          style={StyleSheet.absoluteFill}>
          <Image key={theme.background} accessible={false} source={images[theme.background]}
            resizeMode="cover" fadeDuration={0} style={styles.image} />
        </LinearGradient>
      )}
    </View>
  );
}

export function usePageStyle() {
  useAppTheme();
  return styles.clear;
}

export function PageGradient(props: ComponentProps<typeof LinearGradient>) {
  return <LinearGradient {...props} style={[props.style, styles.clear]} colors={['transparent', 'transparent']} locations={undefined} />;
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', backgroundColor: '#FFFFFF' },
  image: { width: '100%', height: '100%' },
  clear: { backgroundColor: 'transparent' },
});
