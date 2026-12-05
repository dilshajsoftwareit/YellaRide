import { localizedAlert } from '../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, Modal, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getBookingRider, getSavedRiders, saveRiders, setBookingRider, type Rider,
} from '../services/rider';
import { colors, spacing, radius } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

export default function RiderChip() {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<Rider | null>(null);
  const [picked, setPicked] = useState<Rider | null>(null); // null means Myself
  const [saved, setSaved] = useState<Rider[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  // Reload every time the screen is shown.
  useFocusEffect(
    useCallback(() => {
      getBookingRider().then(setCurrent);
      getSavedRiders().then(setSaved);
    }, [])
  );

  const openSheet = () => {
    setPicked(current);
    setAdding(false);
    setOpen(true);
  };

  const addRider = async () => {
    if (name.trim().length < 2 || phone.length !== 10) {
      localizedAlert('Add rider', 'Enter the rider name and a 10-digit phone number.');
      return;
    }
    const rider: Rider = { id: String(Date.now()), name: name.trim(), phone };
    const next = saved.concat([rider]);
    setSaved(next);
    await saveRiders(next);
    setPicked(rider);
    setName('');
    setPhone('');
    setAdding(false);
  };

  const removeRider = (r: Rider) =>
    localizedAlert('Remove rider', 'Remove ' + r.name + '?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const next = saved.filter((x) => x.id !== r.id);
          setSaved(next);
          await saveRiders(next);
          if (picked && picked.id === r.id) setPicked(null);
        },
      },
    ]);

  const onDone = async () => {
    await setBookingRider(picked);
    setCurrent(picked);
    setOpen(false);
  };

  const label = current ? 'For ' + current.name.split(' ')[0] : 'For me';

  return (
    <>
      <Pressable style={styles().chip} onPress={openSheet}>
        <Text style={styles().chipText} numberOfLines={1}>{label}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.ink} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <Pressable style={styles().overlay} onPress={() => setOpen(false)} />
          <View style={[styles().sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles().handle} />
            <Text style={styles().title}>Booking ride for</Text>

            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 360 }}>
              <Pressable style={styles().row} onPress={() => setPicked(null)}>
                <Ionicons name="person-circle-outline" size={28} color={colors.ink} />
                <Text style={styles().rowText}>Myself</Text>
                <Ionicons
                  name={picked === null ? 'radio-button-on' : 'radio-button-off'}
                  size={26}
                  color={picked === null ? colors.power : colors.muted}
                />
              </Pressable>

              {saved.map((r) => {
                const on = picked !== null && picked.id === r.id;
                return (
                  <Pressable key={r.id} style={styles().row} onPress={() => setPicked(r)}>
                    <Ionicons name="person-outline" size={26} color={colors.ink} />
                    <View style={{ flex: 1, marginLeft: spacing.md }}>
                      <Text style={styles().rowName} translate={false}>{r.name}</Text>
                      <Text style={styles().rowSub} translate={false}>+91 {r.phone}</Text>
                    </View>
                    <Pressable hitSlop={10} onPress={() => removeRider(r)} style={{ marginRight: 12 }}>
                      <Ionicons name="trash-outline" size={20} color={colors.muted} />
                    </Pressable>
                    <Ionicons
                      name={on ? 'radio-button-on' : 'radio-button-off'}
                      size={26}
                      color={on ? colors.power : colors.muted}
                    />
                  </Pressable>
                );
              })}

              {adding ? (
                <View style={styles().form}>
                  <TextInput keyboardAppearance={colors.scheme}
                    style={styles().input}
                    placeholder="Rider name"
                    placeholderTextColor={colors.muted}
                    value={name}
                    onChangeText={setName}
                  />
                  <TextInput keyboardAppearance={colors.scheme}
                    style={styles().input}
                    placeholder="Rider phone (10 digits)"
                    placeholderTextColor={colors.muted}
                    keyboardType="number-pad"
                    maxLength={10}
                    value={phone}
                    onChangeText={(t) => setPhone(t.replace(/\D/g, ''))}
                  />
                  <Pressable style={styles().saveRider} onPress={addRider}>
                    <Text style={styles().saveRiderText}>Save rider</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable style={styles().row} onPress={() => setAdding(true)}>
                  <Ionicons name="person-add" size={24} color={colors.power} />
                  <Text style={styles().addText}>Add new rider</Text>
                </Pressable>
              )}
            </ScrollView>

            <View style={styles().note}>
              <Ionicons name="information-circle" size={20} color={colors.muted} />
              <Text style={styles().noteText}>The driver will contact the rider on this number.</Text>
            </View>

            <Pressable style={styles().done} onPress={onDone}>
              <Text style={styles().doneText}>Done</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 16,
    borderRadius: 24, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  chipText: { fontSize: 15, fontWeight: '600', color: colors.ink, marginRight: 6, maxWidth: 110 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg, paddingTop: spacing.sm,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  rowText: { flex: 1, marginLeft: spacing.md, fontSize: 18, fontWeight: '600', color: colors.ink },
  rowName: { fontSize: 17, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  addText: { marginLeft: spacing.md, fontSize: 18, fontWeight: '600', color: colors.power },
  form: { paddingVertical: spacing.sm },
  input: {
    minHeight: 50, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.ink, marginBottom: spacing.sm,
  },
  saveRider: { borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.power, paddingVertical: 12, alignItems: 'center' },
  saveRiderText: { fontSize: 15, fontWeight: '700', color: colors.power },
  note: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.md,
    borderRadius: radius.card, backgroundColor: colors.background,
  },
  noteText: { flex: 1, marginLeft: 8, fontSize: 14, color: colors.muted },
  done: { marginTop: spacing.md, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  doneText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));