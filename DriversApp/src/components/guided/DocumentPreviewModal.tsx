import { useUiText } from '../../i18n/useUiText';
import React, { useState } from 'react';
import { Image, Modal, ScrollView, Text, View, Pressable } from 'react-native';
import { AppButton, Icon, ScreenContainer, ScreenHeader, StatusChip } from '..';
import { useTheme } from '../../hooks/useTheme';
export function DocumentPreviewModal({
  uri,
  title,
  onClose,
  onReplace,
  onDelete,
  declineLabel,
}: {
  uri?: string;
  title: string;
  onClose: () => void;
  onReplace?: () => void;
  onDelete?: () => void;
  declineLabel?: string;
}) {
  const ui = useUiText();
  const { colors, typography } = useTheme();
  const [pdfError, setPdfError] = useState('');
  const [openingPdf, setOpeningPdf] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [failed, setFailed] = useState(false);
  const isPdf = Boolean(uri?.toLowerCase().split('?')[0].endsWith('.pdf'));
  const openPdf = async () => {
    if (!uri || openingPdf) return;
    setOpeningPdf(true);
    setPdfError('');
    try {
      const { File } = await import('expo-file-system');
      const file = new File(uri);
      if (!(await file.canPreview())) {
        setPdfError('No PDF viewer is available, or the file is missing.');
        return;
      }
      await file.preview({ mimeType: 'application/pdf' });
    } catch {
      setPdfError('Unable to open this PDF. Please check the saved file and PDF viewer.');
    } finally {
      setOpeningPdf(false);
    }
  };
  return (
    <Modal
      visible={Boolean(uri)}
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => {
        setZoom(false);
        setFailed(false);
        setPdfError('');
      }}
    >
      <ScreenContainer
        header={<ScreenHeader title={title} onBack={onClose} />}
        footer={
          <View style={{ gap: 8 }}>
            <AppButton label={ui("Looks good")} onPress={onClose} />
            {onReplace && <AppButton label={ui("Retake / Replace")} variant="secondary" onPress={onReplace} />}
            {onDelete && <AppButton label={declineLabel ?? ui("Delete")} variant="ghost" onPress={onDelete} />}
          </View>
        }
      >
        {isPdf ? (
          <View style={{ minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <Icon name="FileText" size={56} color={colors.primary} />
            <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>PDF document selected</Text>
            <Text style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}>Open the saved document using your device PDF viewer.</Text>
            <AppButton label="Open PDF" loading={openingPdf} onPress={() => void openPdf()} />
            {!!pdfError && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{pdfError}</Text>}
          </View>
        ) : uri && !uri.startsWith('camera://') && !failed ? (
          <ScrollView horizontal maximumZoomScale={4}>
            <Image
              accessible
              accessibilityLabel={title}
              source={{ uri }}
              resizeMode="contain"
              onError={() => setFailed(true)}
              style={{ width: zoom ? 650 : 300, height: zoom ? 800 : 400 }}
            />
          </ScrollView>
        ) : (
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {failed
              ? 'Unable to open image.'
              : 'Demo capture — no image file'}
          </Text>
        )}
        {!isPdf && uri && !uri.startsWith('camera://') && !failed && <AppButton
          label={zoom ? 'Fit image' : ui("Zoom in")}
          variant="ghost"
          onPress={() => setZoom(!zoom)}
        />}
      </ScreenContainer>
    </Modal>
  );
}
export function UploadPreview({
  title,
  uri,
  onCamera,
  onGallery,
  onDelete,
  status = 'File uploaded',
  needsRetake = false,
  guide,
  showHint = true,
  disabled = false,
}: {
  title: string;
  uri?: string;
  onCamera: () => void;
  onGallery?: () => void;
  onDelete: () => void;
  status?: string;
  needsRetake?: boolean;
  guide?: React.ReactNode;
  showHint?: boolean;
  disabled?: boolean;
}) {
  const ui = useUiText();
  const [open, setOpen] = useState(false);
  const { colors, radii, typography } = useTheme();
  const isPdf = Boolean(uri?.toLowerCase().split('?')[0].endsWith('.pdf'));
  return (
    <View
      style={{
        gap: 12,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radii.lg,
        padding: 14,
        backgroundColor: colors.surface,
        marginVertical: 8,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Icon name="FileCheck" size={22} color={colors.primary} />
        <Text style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}>{title}</Text>
        {uri ? (
          <StatusChip
            label={needsRetake ? ui("Retake") : 'Uploaded'}
            tone={needsRetake ? 'danger' : 'online'}
          />
        ) : null}
      </View>
      <View style={{ flexDirection: uri ? 'row' : 'column', gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          accessibilityLabel={uri ? 'Preview ' + title : 'Upload ' + title}
          onPress={uri ? () => setOpen(true) : (onGallery ?? onCamera)}
          style={{
            flex: uri ? 1 : undefined,
            minHeight: uri ? 125 : 190,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: 12,
            borderRadius: radii.sm,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.inputBorder,
            backgroundColor: colors.inputFill,
          }}
        >
          {isPdf ? (
            <View style={{ alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 100 }}>
              <Icon name="FileText" size={40} color={colors.primary} />
              <Text style={[typography.bodyStrong, { color: colors.primary }]}>PDF</Text>
            </View>
          ) : uri && !uri.startsWith('camera://') ? (
            <Image source={{ uri }} resizeMode="contain" style={{ width: '100%', height: 100 }} />
          ) : (
            (guide ?? <Icon name={uri ? 'FileCheck' : 'Upload'} size={40} color={colors.primary} />)
          )}
          <Text style={[typography.bodyStrong, { color: colors.textPrimary, textAlign: 'center' }]}>
            {uri ? 'Tap to preview' : 'Upload ' + title}
          </Text>
            {!uri ? (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>{ui("PNG, JPEG or PDF · up to 10 MB")}</Text>
          ) : null}
        </Pressable>
        {uri ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Change ' + title}
            disabled={disabled}
            onPress={onGallery ?? onCamera}
            style={{
              width: '35%',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              borderRadius: radii.sm,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: colors.inputBorder,
              backgroundColor: colors.inputFill,
            }}
          >
            <Icon name="Plus" size={26} color={colors.primary} />
            <Text style={{ color: colors.primary }}>{ui("Change file")}</Text>
          </Pressable>
        ) : null}
      </View>
      {uri ? (
        <View
          style={{
            flexDirection: 'row',
            gap: 8,
            alignItems: 'center',
            padding: 10,
            borderRadius: 8,
            backgroundColor: needsRetake ? colors.dangerSoft : colors.onlineSoft,
          }}
        >
          <Icon name="CheckCircle2" size={16} color={needsRetake ? colors.danger : colors.online} />
          <Text
            style={[
              typography.caption,
              { flex: 1, color: needsRetake ? colors.danger : colors.online },
            ]}
          >
            {status}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Delete ' + title}
            disabled={disabled}
            onPress={onDelete}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ color: colors.danger }}>{ui("Remove")}</Text>
          </Pressable>
        </View>
      ) : null}
      <AppButton
        label={uri ? 'Retake photo' : 'Use camera'}
        icon="Camera"
        variant="ghost"
        disabled={disabled}
        onPress={onCamera}
      />
      {showHint ? (
        <Text style={[typography.caption, { color: colors.textSecondary }]}>{ui("All four corners visible, no glare, text readable. Documents are submitted for review.")}</Text>
      ) : null}
      <DocumentPreviewModal
        uri={open ? uri : undefined}
        title={title}
        onClose={() => setOpen(false)}
        onReplace={() => {
          setOpen(false);
          onCamera();
        }}
        onDelete={() => {
          setOpen(false);
          onDelete();
        }}
      />
    </View>
  );
}
