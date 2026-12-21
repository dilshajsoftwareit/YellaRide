import { useUiText } from '../i18n/useUiText';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from './Icon';

export function UrbanSectionHeader({ title, onBack, onInfo }: { title: string; onBack: () => void; onInfo?: () => void }) {
  const ui = useUiText();
  return <View style={{ backgroundColor: '#083D91', minHeight: 74, flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={ui("Go back")} onPress={onBack} style={{ width: 42, height: 48, justifyContent: 'center', alignItems: 'center' }}>
      <Icon name="ArrowLeft" size={25} color="#FFFFFF" />
    </Pressable>
    <Text style={{ color: '#FFFFFF', fontWeight: '900', fontStyle: 'italic', fontSize: 18, letterSpacing: -0.6 }}>Yella<Text style={{ color: '#FFC928' }}>Ride</Text></Text>
    <View style={{ height: 24, width: 1, backgroundColor: '#8BA1BF' }} />
    <Text accessibilityRole="header" style={{ flex: 1, color: '#FFFFFF', fontWeight: '700', fontSize: 18, lineHeight: 23 }}>{title}</Text>
    {onInfo ? <Pressable accessibilityRole="button" accessibilityLabel={ui("More information")} onPress={onInfo} style={{ width: 36, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}><Icon name="Info" size={24} color="#FFFFFF" /></Pressable> : null}
  </View>;
}
