import { ThemedBackground } from '../theme/AppBackground';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

const edge = () => (colors.scheme === 'dark' ? '#3B4A6E' : 'transparent');
const CARD_GRADIENT_LIGHT: [string, string, ...string[]] = ['#E4EEFF', '#F4F8FF', '#FFFFFF'];

type Props = {
  visible: boolean;
  onClose: () => void;
  defaultEmail?: string;
  /** Backend call. Throw/reject to keep the sheet open and show an error. */
  onSubmit?: (payload: { from: Date; to: Date; email: string }) => Promise<void> | void;
};

type PickerField = 'from' | 'to' | null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function RequestHistorySheet({ visible, onClose, defaultEmail = '', onSubmit }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [email, setEmail] = useState(defaultEmail);
  const [picker, setPicker] = useState<PickerField>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetSheet = () => {
    if (visible) {
      setFrom(null);
      setTo(null);
      setEmail(defaultEmail);
      setPicker(null);
    }
  };

  const validEmail = EMAIL_RE.test(email.trim());
  const validRange = !!from && !!to && from.getTime() <= to.getTime();
  const canSubmit = validEmail && validRange && !submitting;

  const onPick = (event: DateTimePickerEvent, date?: Date) => {
    const field = picker;
    if (Platform.OS === 'android') setPicker(null);
    if (event.type !== 'set' || !date || !field) return;
    if (field === 'from') {
      setFrom(date);
      if (to && date.getTime() > to.getTime()) setTo(null);
    } else {
      setTo(date);
    }
  };

  const submit = async () => {
    if (!canSubmit || !from || !to) return;
    const sentTo = email.trim();
    const fromLabel = formatDate(from);
    const toLabel = formatDate(to);
    setSubmitting(true);
    try {
      // TODO (backend): the API call goes in the onSubmit prop. The server emails the ride history.
      if (onSubmit) await onSubmit({ from, to, email: sentTo });
      onClose();
      setTimeout(() => {
        localizedAlert(
          'Ride history sent',
          `Your ride history from ${fromLabel} to ${toLabel} has been sent to ${sentTo}.`
        );
      }, 300);
    } catch (e) {
      console.warn('Ride history request failed:', e);
      localizedAlert('Request failed', 'Could not request ride history. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const today = new Date();

  return (
    <Modal onShow={resetSheet} visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles().overlay}>
        <Pressable style={styles().backdrop} onPress={onClose} accessibilityLabel="Close" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <LinearGradient
            colors={colors.scheme === 'dark' ? [colors.surface, colors.surface] : CARD_GRADIENT_LIGHT}
            style={[styles().sheet, { paddingBottom: insets.bottom + spacing.md }]}
          >
            <ThemedBackground topRadius={28} />
            <View style={styles().handle} />
            <Text style={styles().title}>Request details duration</Text>

            <Text style={styles().label}>FROM DATE</Text>
            <Pressable
              style={styles().field}
              onPress={() => setPicker('from')}
              accessibilityRole="button"
              accessibilityLabel="Select from date"
            >
              <Ionicons name="calendar-outline" size={22} color={colors.muted} />
              <Text style={[styles().fieldText, !from && styles().placeholder]} translate={false}>
                {from ? formatDate(from) : 'Select date'}
              </Text>
            </Pressable>

            <Text style={styles().label}>TO DATE</Text>
            <Pressable
              style={styles().field}
              onPress={() => setPicker('to')}
              accessibilityRole="button"
              accessibilityLabel="Select to date"
            >
              <Ionicons name="calendar-outline" size={22} color={colors.muted} />
              <Text style={[styles().fieldText, !to && styles().placeholder]} translate={false}>
                {to ? formatDate(to) : 'Select date'}
              </Text>
            </Pressable>

            <Text style={styles().label}>YOUR EMAIL</Text>
            <View style={[styles().field, email.length > 0 && !validEmail && styles().fieldError]}>
              <Ionicons name="mail-outline" size={22} color={colors.muted} />
              <TextInput
                style={styles().input}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email"
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {email.length > 0 && (
                <Pressable hitSlop={8} onPress={() => setEmail('')} accessibilityLabel="Clear email">
                  <Ionicons name="close" size={22} color={colors.ink} />
                </Pressable>
              )}
            </View>

            <Pressable
              style={[styles().button, !canSubmit && styles().buttonDisabled]}
              onPress={submit}
              disabled={!canSubmit}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit }}
            >
              <Text style={[styles().buttonText, !canSubmit && styles().buttonTextDisabled]}>
                Request Ride History
              </Text>
            </Pressable>
          </LinearGradient>
        </KeyboardAvoidingView>

        {picker && (
          <DateTimePicker
            value={(picker === 'from' ? from : to) ?? today}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            maximumDate={today}
            minimumDate={picker === 'to' && from ? from : undefined}
            onChange={onPick}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15, 23, 42, 0.55)' },
  sheet: {
    borderTopWidth: 1, borderColor: edge(),
    backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: spacing.md, paddingTop: spacing.sm, elevation: 14,
  },
  handle: {
    alignSelf: 'center', width: 40, height: 4, borderRadius: 2,
    backgroundColor: colors.border, marginBottom: spacing.md,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: spacing.md },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 8 },
  field: {
    minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: radius.pill, borderWidth: 1, borderColor: edge(),
    paddingHorizontal: spacing.md, marginBottom: spacing.md, backgroundColor: colors.surface,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  fieldError: { borderColor: colors.danger },
  fieldText: { flex: 1, fontSize: 17, color: colors.ink },
  placeholder: { color: colors.muted },
  input: { flex: 1, fontSize: 17, color: colors.ink, paddingVertical: 0 },
  button: {
    minHeight: 56, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, backgroundColor: colors.power, marginTop: spacing.xs,
  },
  buttonDisabled: { backgroundColor: colors.scheme === 'dark' ? colors.powerLight : colors.lightBlueSurface },
  buttonText: { fontSize: 17, fontWeight: '700', color: colors.white },
  buttonTextDisabled: { color: colors.muted },
}));