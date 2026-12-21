import { useUiText } from '../../i18n/useUiText';
import React from 'react';
import { ImageBackground, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Icon } from '../Icon';

export const urban = { navy: '#09254F', blue: '#104DA7', yellow: '#FFC928', white: '#FFFFFF', ink: '#10243C', muted: '#63748A', border: '#DCE4EC' };

export function UrbanWordmark({ compact = false }: { compact?: boolean }) {
  const ui = useUiText();
  return (
    <View accessible accessibilityLabel={ui("YellaRide Driver")} style={styles.brand}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="MapPin" size={compact ? 25 : 34} color={urban.yellow} strokeWidth={2.5} />
        <Text style={{ color: urban.white, fontWeight: '900', fontStyle: 'italic', fontSize: compact ? 29 : 42, letterSpacing: -1.8 }}>
          Yella<Text style={{ color: urban.yellow }}>Ride</Text>
        </Text>
      </View>
      <Text style={{ color: '#D5E3F5', fontSize: 12, fontWeight: '600', letterSpacing: 2 }}>{ui("DRIVER APP")}</Text>
    </View>
  );
}

export function UrbanHero({ children, compact = false }: React.PropsWithChildren<{compact?: boolean}>) {
  return (
    <ImageBackground source={require('../../assets/premium/urban-hero.png')} resizeMode="cover"
      style={{ width: '100%', minHeight: compact ? 180 : 260, flex: compact ? undefined : 1, backgroundColor: urban.navy }}>
      <LinearGradient colors={['rgba(8,29,56,0.82)', 'rgba(8,29,56,0.05)', 'rgba(8,29,56,0.70)']} style={StyleSheet.absoluteFill} />
      {children}
    </ImageBackground>
  );
}

/** Native auth form; the only bitmap is decorative photography behind the header. */
export function UrbanAuthLayout({ children, back, compact = false }: React.PropsWithChildren<{back: () => void; compact?: boolean}>) {
  const ui = useUiText();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: urban.navy }} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <UrbanHero compact={compact}>
            <View style={{ paddingTop: 16, alignItems: 'center', paddingBottom: compact ? 85 : 130 }}>
              <UrbanWordmark compact={compact} />
            </View>
          </UrbanHero>
          <SafeAreaView edges={['bottom']} style={styles.form}>
            <View style={{ alignSelf: 'flex-start', marginBottom: 10 }}>
              <Text accessibilityRole="button" accessibilityLabel={ui("Go back")} onPress={back}
                style={{ color: urban.blue, fontWeight: '600', paddingVertical: 8, fontSize: 15 }}>{ui("‹ Back")}</Text>
            </View>
            {children}
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  brand: { alignItems: 'center', gap: 3 },
  form: { marginTop: -22, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: '#FFFFFF', flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 15 },
});
