import { useUiText } from '../../i18n/useUiText';
import React from 'react';
import { ActivityIndicator, ImageBackground, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { UrbanWordmark, urban } from '../../components/auth/UrbanAuthLayout';

export function SplashScreen() {
  const ui = useUiText();
  return (
    <ImageBackground source={require('../../assets/premium/urban-road.png')} resizeMode="cover" style={{ flex: 1, backgroundColor: urban.navy }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: '25%' }}>
          <UrbanWordmark />
          <Text style={{ color: '#DAE5F3', fontSize: 14, marginTop: 14, fontWeight: '500' }}>{ui("Move smart. Move forward.")}</Text>
        </View>
        <View style={{ padding: 30, alignItems: 'center', gap: 12 }}>
          <ActivityIndicator color={urban.yellow} />
          <Text style={{ color: '#FFFFFF', fontSize: 13 }}>{ui("Getting things ready…")}</Text>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}
