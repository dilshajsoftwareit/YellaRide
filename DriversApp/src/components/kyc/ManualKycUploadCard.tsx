import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import { Card, Icon } from '../../components';
import { InAppCameraModal } from './InAppCameraModal';
import { useTheme } from '../../hooks/useTheme';

export function ManualKycUploadCard({ label, required = true, uri, onChange }: { label: string; required?: boolean; uri?: string; onChange: (uri?: string) => void }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [sourceOpen, setSourceOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const chooseGallery = async () => {
    setSourceOpen(false);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!result.canceled && result.assets[0]) onChange(result.assets[0].uri);
  };
  return <>
    <Card style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{label}</Text>
        <Text style={[typography.caption, { color: required ? colors.danger : colors.textSecondary }]}>{required ? 'Required' : 'Optional'}</Text>
      </View>
      {uri ? <Image source={{ uri }} style={{ width: '100%', height: 150, borderRadius: radii.sm }} resizeMode="cover" /> : <View style={{ height: 92, borderRadius: radii.sm, backgroundColor: colors.inputFill, alignItems: 'center', justifyContent: 'center' }}><Icon name="Image" size={28} color={colors.textMuted} /><Text style={[typography.caption, { color: colors.textSecondary }]}>Add a clear document photo</Text></View>}
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${uri ? 'Replace' : 'Upload'} ${label}`} onPress={() => setSourceOpen(true)} style={{ minHeight: 48, flex: 1, borderRadius: radii.sm, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={[typography.bodyStrong, { color: colors.onPrimary }]}>{uri ? 'Replace' : 'Upload photo'}</Text></Pressable>
        {uri ? <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${label}`} onPress={() => onChange(undefined)} style={{ minHeight: 48, paddingHorizontal: spacing.md, borderRadius: radii.sm, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' }}><Text style={[typography.bodyStrong, { color: colors.danger }]}>Remove</Text></Pressable> : null}
      </View>
    </Card>
    <Modal transparent visible={sourceOpen} animationType="slide" onRequestClose={() => setSourceOpen(false)}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close upload options" onPress={() => setSourceOpen(false)} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay }}>
        <View style={{ backgroundColor: colors.surface, padding: spacing.md, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg, gap: spacing.xs }}>
          <Text style={[typography.title, { color: colors.textPrimary }]}>Add {label}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Take photo" onPress={() => { setSourceOpen(false); setCameraOpen(true); }} style={{ minHeight: 52, justifyContent: 'center' }}><Text style={[typography.bodyStrong, { color: colors.primary }]}>Take photo</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Choose from gallery" onPress={() => void chooseGallery()} style={{ minHeight: 52, justifyContent: 'center' }}><Text style={[typography.bodyStrong, { color: colors.primary }]}>Choose from gallery</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={() => setSourceOpen(false)} style={{ minHeight: 52, justifyContent: 'center' }}><Text style={[typography.bodyStrong, { color: colors.textSecondary }]}>Cancel</Text></Pressable>
        </View>
      </Pressable>
    </Modal>
    <InAppCameraModal visible={cameraOpen} title={label} guideText="Keep all corners visible and the document readable." onClose={() => setCameraOpen(false)} onCaptured={(captured) => { setCameraOpen(false); onChange(captured); }} />
  </>;
}
