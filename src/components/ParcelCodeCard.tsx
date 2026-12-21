import { LocalizedText as Text, LocalizedPressable as Pressable } from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

type Props = {
  qrValue: string;
  code: string;
  title: string;
  hint: string;
  codeLabel: string;
  onSend?: () => void; // shows a "Send to receiver" link when given
  sendLabel?: string;
};

// QR and OTP card used for the parcel pickup and the parcel delivery.
// Tap the QR to enlarge it. The OTP is hidden until the eye is tapped.
export default function ParcelCodeCard({ qrValue, code, title, hint, codeLabel, onSend, sendLabel }: Props) {
  useAppTheme();
  const [big, setBig] = useState(false);
  const [showCode, setShowCode] = useState(false);

  return (
    <View style={styles().box}>
      <Pressable style={styles().qrWrap} onPress={() => setBig(true)} accessibilityRole="button" accessibilityLabel="Enlarge QR code">
        <QRCode value={qrValue} size={104} />
      </Pressable>
      <View style={styles().copy}>
        <Text style={styles().title}>{title}</Text>
        <Text style={styles().hint}>Tap the QR to enlarge it</Text>
        <View style={styles().codeRow}>
          <Text style={styles().codeLabel}>{codeLabel}</Text>
          <Text style={styles().codeValue} translate={false}>{showCode ? code || '----' : '••••'}</Text>
          <Pressable hitSlop={10} onPress={() => setShowCode(!showCode)} accessibilityRole="button" accessibilityLabel={showCode ? 'Hide code' : 'Show code'}>
            <Ionicons name={showCode ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.power} />
          </Pressable>
        </View>
        <Text style={styles().hint}>{hint}</Text>
        {onSend ? (
          <Pressable style={styles().sendRow} onPress={onSend} accessibilityRole="button">
            <Ionicons name="paper-plane-outline" size={16} color={colors.power} />
            <Text style={styles().sendText}>{sendLabel ?? 'Send to receiver'}</Text>
          </Pressable>
        ) : null}
      </View>

      <Modal visible={big} transparent animationType="fade" onRequestClose={() => setBig(false)}>
        <Pressable style={styles().modalBg} onPress={() => setBig(false)}>
          <View style={styles().modalCard}>
            <QRCode value={qrValue} size={260} />
            <Text style={styles().modalText}>{title}</Text>
            <Text style={styles().hint}>Tap anywhere to close</Text>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.sm, borderRadius: 22, borderWidth: 1,
    backgroundColor: colors.scheme === 'dark' ? colors.background : colors.surface,
    borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  qrWrap: { padding: 8, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.border },
  copy: { flex: 1, marginLeft: spacing.md },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink },
  hint: { fontSize: 12, color: colors.muted, marginTop: 2 },
  codeRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  codeLabel: { fontSize: 13, fontWeight: '700', color: colors.ink },
  codeValue: { fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: 4, marginHorizontal: spacing.sm },
  sendRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  sendText: { marginLeft: 6, fontSize: 13, fontWeight: '700', color: colors.power },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  modalCard: { alignItems: 'center', padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface },
  modalText: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: spacing.md },
}));