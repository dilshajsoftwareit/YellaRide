import { stageKycFile } from '../../services/storage/kycFiles';
import { useAppStore } from '../../store/useAppStore';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Image, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { AppButton } from '../AppButton';
import { Card } from '../Card';
import { Icon, IconName } from '../Icon';
import { ScreenContainer } from '../ScreenContainer';
import { StepHeader } from '../guided/StepWizard';
import { DocumentPreviewModal } from '../guided/DocumentPreviewModal';
import { InAppCameraModal } from './InAppCameraModal';
import { useTheme } from '../../hooks/useTheme';

const BLUE = '#083D91';
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_DOCUMENT_TYPES = ['image/png', 'image/jpeg', 'application/pdf'];
const STEPS: Record<string, number> = {
  'Personal Information': 1,
  'Aadhaar or PAN': 2,
  'Driving License': 3,
  'Vehicle Verification': 4,
  'Optional Vehicle Documents': 4,
  'Review Details': 4,
};

export function KycReferenceScreen({
  title,
  standalone = false,
  children,
  onContinue,
  continueLabel = 'Continue',
  disabled = false,
}: {
  title: string;
  standalone?: boolean;
  children: React.ReactNode;
  onContinue: () => void;
  continueLabel?: string;
  disabled?: boolean;
}) {
  const navigation = useNavigation();
  const step = STEPS[title];
  return (
    <ScreenContainer
      sceneVariant="welcome"
      header={
        <StepHeader
          title={title}
          step={step ?? 1}
          total={4}
          showStepper={!standalone && step !== undefined}
          onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        />
      }
      footer={
        <AppButton
          label={continueLabel}
          variant="primary"
          icon="ArrowRight"
          disabled={disabled}
          onPress={onContinue}
        />
      }
    >
      {children}
    </ScreenContainer>
  );
}

export function KycReferencePanel({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const { colors, spacing, typography } = useTheme();
  return (
    <Card style={{ gap: spacing.sm }}>
      {title ? (
        <Text style={[typography.title, { color: colors.textPrimary }]}>{title}</Text>
      ) : null}
      {children}
    </Card>
  );
}

export function KycReferenceInput({
  label,
  value,
  placeholder,
  onChangeText,
  keyboardType,
  autoCapitalize = 'sentences',
  maxLength,
  error,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'number-pad' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'characters';
  maxLength?: number;
  error?: string;
}) {
  const { colors, typography } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[typography.bodyStrong, { color: colors.textSecondary, fontSize: 15 }]}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        placeholder={placeholder}
        placeholderTextColor="#8A8F96"
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        style={{
          minHeight: 46,
          borderWidth: 1,
          borderColor: error ? colors.danger : '#C9D8EA',
          borderRadius: 12,
          paddingHorizontal: 16,
          color: colors.textPrimary,
          fontSize: 16,
          backgroundColor: '#F7F9FC',
        }}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}

export function KycReferencePhotoTile({
  label,
  icon = 'Camera',
  uri,
  required = true,
  imageOnly = false,
  onChange,
}: {
  label: string;
  icon?: IconName;
  uri?: string;
  required?: boolean;
  imageOnly?: boolean;
  onChange: (uri?: string) => void;
}) {
  const { colors, spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [camera, setCamera] = useState(false);
  const [pickerError, setPickerError] = useState('');

  const saveFile = async (source: string, fileName?: string, mimeType?: string) => {
    setPickerError('');
    try {
      const id = useAppStore.getState().driver?.id;
      if (!id) throw new Error('Session expired');
      const saved = await stageKycFile(id, source, fileName, mimeType);
      if (useAppStore.getState().driver?.id === id) onChange(saved);
    } catch (error) { setPickerError(error instanceof Error ? error.message : 'Unable to save document. Please retry.'); }
  };
  const chooseFile = async () => {
    setOpen(false);
    setPickerError('');
    if (imageOnly) {
      try {
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
        if (result.canceled || !result.assets[0]) return;
        const asset = result.assets[0];
        if (asset.fileSize && asset.fileSize > MAX_DOCUMENT_SIZE_BYTES) { setPickerError('File must be 10 MB or smaller.'); return; }
        await saveFile(asset.uri, asset.fileName ?? undefined, asset.mimeType);
      } catch { setPickerError('Unable to open gallery. Please retry.'); }
      return;
    }
    try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ALLOWED_DOCUMENT_TYPES,
      copyToCacheDirectory: false,
      multiple: false,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.mimeType && !ALLOWED_DOCUMENT_TYPES.includes(asset.mimeType)) {
      setPickerError('Choose a PNG, JPEG, or PDF file.');
      return;
    }
    if (typeof asset.size === 'number' && asset.size > MAX_DOCUMENT_SIZE_BYTES) {
      setPickerError('File must be 10 MB or smaller.');
      return;
    }
    await saveFile(asset.uri, asset.name, asset.mimeType);
    } catch { setPickerError('Unable to open files. Please retry.'); }
  };

  const isPdf = uri?.toLowerCase().split('?')[0].endsWith('.pdf');
  return (
    <View style={{ flex: 1, gap: 7 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={uri ? `Preview ${label} document` : `Add ${label} document`}
        onPress={() => (uri ? setPreviewOpen(true) : setOpen(true))}
        style={{
          minHeight: 64,
          padding: 8,
          flexDirection: 'row',
          gap: 6,
          borderRadius: 12,
          borderWidth: 1,
          borderStyle: uri ? 'solid' : 'dashed',
          borderColor: uri ? BLUE : '#C9D8EA',
          backgroundColor: colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {uri && !isPdf && !uri.startsWith('camera://') ? (
          <Image
            source={{ uri }}
            style={{ width: 36, height: 40, borderRadius: 6 }}
            resizeMode="cover"
          />
        ) : (
          <Icon name={isPdf ? 'FileText' : icon} size={20} color={colors.primary} />
        )}
        <Text style={{ flexShrink: 1, fontWeight: '700', color: colors.textPrimary, fontSize: 14 }}>
          {label}
          {!required ? ' (optional)' : ''}
        </Text>
      </Pressable>
      {pickerError ? (
        <Text style={{ color: colors.danger, fontSize: 12 }}>{pickerError}</Text>
      ) : null}

      <Modal transparent visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close upload options"
          onPress={() => setOpen(false)}
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              padding: spacing.md,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              gap: spacing.xs,
            }}
          >
            <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '800' }}>
              Add {label}
            </Text>
            <AppButton
              label="Take photo"
              icon="Camera"
              onPress={() => {
                setOpen(false);
                setCamera(true);
              }}
            />
            <AppButton
              label={imageOnly ? "Choose from gallery" : "Choose file"}
              icon="FileText"
              variant="secondary"
              onPress={() => void chooseFile()}
            />
            <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
              {imageOnly ? "Images only · up to 10 MB" : "PNG, JPEG or PDF · up to 10 MB"}
            </Text>
            <AppButton label="Cancel" variant="ghost" onPress={() => setOpen(false)} />
          </View>
        </Pressable>
      </Modal>

      <DocumentPreviewModal
        uri={previewOpen ? uri : undefined}
        title={`${label} document`}
        onClose={() => setPreviewOpen(false)}
        onReplace={() => {
          setPreviewOpen(false);
          setOpen(true);
        }}
        onDelete={() => {
          setPreviewOpen(false);
          onChange(undefined);
        }}
        declineLabel="Delete"
      />
      <InAppCameraModal
        visible={camera}
        title={label}
        guideText="Keep the document clear and all corners visible."
        onClose={() => setCamera(false)}
        onCaptured={(captured) => {
          setCamera(false);
          void saveFile(captured);
        }}
      />
    </View>
  );
}
