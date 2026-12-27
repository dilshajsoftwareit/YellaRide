import { ThemedBackground } from '../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useState } from 'react';
import {
  View, StyleSheet, Modal, ActivityIndicator, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getProfile } from '../services/userProfile';
import { sendReceipt, EMAIL_RE } from '../services/receipts';
import { colors, spacing, radius } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

type Props = {
  visible: boolean;
  rideId: string; // used for the request
  parcelMethod?: string;
  label: string; // shown to the person, e.g. #RD1794757
  onClose: () => void;
};

export default function ReceiptSheet({ visible, rideId, label, parcelMethod, onClose }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  // Every time the box opens: start clean and fill in the profile email.
  const resetSheet = () => {
    if (!visible) return;
    setErr('');
    setSent(false);
    setSending(false);
    getProfile().then((p) => setEmail(p.email || ''));
  };

  const close = () => {
    if (!sending) onClose();
  };

  const onSend = async () => {
    const e = email.trim();
    if (!e) {
      setErr('Enter your email address.');
      return;
    }
    if (!EMAIL_RE.test(e)) {
      setErr('That email address does not look right.');
      return;
    }
    setErr('');
    setSending(true);
    try {
      await sendReceipt(rideId, e);
      setSending(false);
      setSent(true);
    } catch (error) {
      setSending(false);
      setErr(error instanceof Error ? error.message : 'Could not send. Please try again.');
    }
  };

  return (
    <Modal onShow={resetSheet} visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles().fill} behavior="padding">
        <Pressable style={styles().backdrop} onPress={close} />
        <View style={[styles().sheet, { paddingBottom: insets.bottom + 16 }]}>
          <ThemedBackground topRadius={24} />
          <View style={styles().handle} />

          {sent ? (
            <View style={styles().sentBox}>
              <View style={styles().sentIcon}>
                <Ionicons name="checkmark" size={40} color={colors.white} />
              </View>
              <Text style={styles().sentTitle}>Demo receipt</Text>
              <Text style={styles().sentText}>
                {parcelMethod ? 'Receipt preview for parcel ' : 'Receipt preview for ride '}{label} to {email.trim()}.
              </Text>
              {!!parcelMethod && <Text style={styles().sentText}>Payment method: {parcelMethod}</Text>}
              <Text style={styles().demo}>Demo only. No email was sent.</Text>
              <Pressable style={styles().primary} onPress={onClose}>
                <Text style={styles().primaryText}>Done</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={styles().title}>Send receipt</Text>
              <Text style={styles().sub}>
                {parcelMethod ? 'Preview a simulated email receipt for parcel ' : 'Preview a simulated email receipt for ride '}{label}.
              </Text>
              {!!parcelMethod && <Text style={styles().sub}>Payment method: {parcelMethod}</Text>}

              <Text style={styles().inputLabel}>Email address</Text>
              <TextInput keyboardAppearance={colors.scheme}
                style={[styles().input, !!err && styles().inputError]}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  setErr('');
                }}
              />
              {!!err && <Text style={styles().error}>{err}</Text>}

              <Pressable
                style={[styles().primary, sending && styles().disabled]}
                onPress={onSend}
                disabled={sending}
              >
                {sending ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles().primaryText}>Send</Text>
                )}
              </Pressable>
              <Pressable style={styles().cancel} onPress={close} disabled={sending}>
                <Text style={styles().cancelText}>Cancel</Text>
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg, paddingTop: spacing.sm,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginTop: 4 },
  inputLabel: { fontSize: 14, fontWeight: '700', color: colors.ink, marginTop: spacing.md, marginBottom: 6 },
  input: {
    minHeight: 52, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.md, fontSize: 16, color: colors.ink,
  },
  inputError: { borderColor: colors.danger },
  error: { fontSize: 12, color: colors.danger, marginTop: 6 },
  primary: {
    marginTop: spacing.md, backgroundColor: colors.primary, borderRadius: radius.button,
    paddingVertical: 16, alignItems: 'center', alignSelf: 'stretch',
  },
  disabled: { backgroundColor: colors.disabledSurface },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  cancel: { alignItems: 'center', paddingVertical: 14 },
  cancelText: { fontSize: 15, fontWeight: '700', color: colors.muted },
  sentBox: { alignItems: 'center', paddingVertical: spacing.md },
  sentIcon: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.success,
    alignItems: 'center', justifyContent: 'center',
  },
  sentTitle: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  sentText: { fontSize: 14, color: colors.muted, marginTop: 6, textAlign: 'center' },
  demo: { fontSize: 12, color: colors.muted, marginTop: 6, textAlign: 'center' },
}));
