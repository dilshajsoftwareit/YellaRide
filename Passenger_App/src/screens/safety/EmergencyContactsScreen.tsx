import NumberPadDone from '../../components/NumberPadDone';
import { useKeyboardForm } from '../../hooks/useKeyboardForm';
import { usePageStyle } from '../../theme/AppBackground';
import { localizedAlert ,
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator, Linking, ScrollView } from 'react-native';
import * as Contacts from 'expo-contacts/legacy';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import {
  getEmergencyContacts, saveEmergencyContacts, normalizePhone, MAX_CONTACTS,
  type EmergencyContact,
} from '../../services/emergency';
import { getProfile } from '../../services/userProfile';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'EmergencyContacts'>;
type Mode = 'checking' | 'ask' | 'blocked' | 'list' | 'manual';

export default function EmergencyContactsScreen({ navigation }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const { scroll, scrollProps, label, input, padding } = useKeyboardForm(2);
  const [mode, setMode] = useState<Mode>('checking');
  const [hasPermission, setHasPermission] = useState(false);
  const [denied, setDenied] = useState(false);
  const [rows, setRows] = useState<EmergencyContact[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<EmergencyContact[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [ownPhone, setOwnPhone] = useState('');
  const [saving, setSaving] = useState(false);

  // Manual entry
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mErr, setMErr] = useState('');

  // Read the phonebook. Contacts stay on this phone and are not uploaded.
  const loadContacts = useCallback(async (own: string) => {
    setMode('list');
    setLoadingList(true);
    try {
      const res = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
        sort: Contacts.SortTypes.FirstName,
      });
      const seen: Record<string, boolean> = {};
      const out: EmergencyContact[] = [];
      for (const c of res.data) {
        // Use the first valid mobile number of each contact.
        let phone: string | null = null;
        for (const n of c.phoneNumbers ?? []) {
          phone = n.number ? normalizePhone(n.number) : null;
          if (phone) break;
        }
        if (!phone || phone === own || seen[phone]) continue;
        seen[phone] = true;
        out.push({ name: (c.name || '').trim() || phone, phone });
      }
      setRows(out);
    } catch (e) {
      console.log('Reading contacts failed:', e);
      localizedAlert('Contacts', 'Could not read your contacts. You can add a number manually.');
      setMode('manual');
    }
    setLoadingList(false);
  }, []);

  // On open: load the saved contacts, then check the contacts permission.
  useEffect(() => {
    (async () => {
      const [s, p] = await Promise.all([getEmergencyContacts(), getProfile()]);
      setPicked(s);
      setSavedCount(s.length);
      setOwnPhone(p.phone);
      const perm = await Contacts.getPermissionsAsync();
      if (perm.granted) {
        setHasPermission(true);
        loadContacts(p.phone);
      } else if (perm.status === 'denied' && !perm.canAskAgain) {
        setMode('blocked');
      } else {
        setMode('ask');
      }
    })();
  }, [loadContacts]);

  const onAllow = async () => {
    const perm = await Contacts.requestPermissionsAsync();
    if (perm.granted) {
      setHasPermission(true);
      setDenied(false);
      loadContacts(ownPhone);
    } else if (!perm.canAskAgain) {
      setMode('blocked');
    } else {
      setDenied(true);
    }
  };

  const limitAlert = () =>
    localizedAlert('Limit reached', 'You can save up to ' + MAX_CONTACTS + ' emergency contacts. Remove one first.');

  const toggle = (c: EmergencyContact) => {
    if (picked.some((p) => p.phone === c.phone)) {
      setPicked(picked.filter((p) => p.phone !== c.phone));
    } else if (picked.length >= MAX_CONTACTS) {
      limitAlert();
    } else {
      setPicked([...picked, c]);
    }
  };

  // In the list, a removal is stored when Save is tapped. In manual entry it is stored at once.
  const onRemove = async (phone: string) => {
    const next = picked.filter((p) => p.phone !== phone);
    setPicked(next);
    setMErr('');
    if (mode === 'manual') {
      try {
        await saveEmergencyContacts(next);
        setSavedCount(next.length);
      } catch {
        setPicked(picked);
        setMErr('Could not remove. Please try again.');
      }
    }
  };

  const onSave = async () => {
    setSaving(true);
    try {
      await saveEmergencyContacts(picked);
      setSaving(false);
      localizedAlert('Saved', 'Emergency contacts saved: ' + picked.length, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch {
      setSaving(false);
      localizedAlert('Could not save', 'Please try again.');
    }
  };

  const onManualSave = async () => {
    const phone = normalizePhone(mPhone);
    if (mName.trim().length < 2) {
      setMErr('Enter the contact name.');
      return;
    }
    if (!phone) {
      setMErr('Enter a valid 10-digit mobile number.');
      return;
    }
    if (phone === ownPhone) {
      setMErr('This is your own number. Choose someone else.');
      return;
    }
    if (picked.some((p) => p.phone === phone)) {
      setMErr('This number is already added.');
      return;
    }
    if (picked.length >= MAX_CONTACTS) {
      setMErr('You can save up to ' + MAX_CONTACTS + ' contacts. Remove one first.');
      return;
    }
    setMErr('');
    setSaving(true);
    try {
      const c = { name: mName.trim(), phone };
      const next = [...picked, c];
      await saveEmergencyContacts(next);
      setPicked(next);
      setSavedCount(next.length);
      setMName('');
      setMPhone('');
      setSaving(false);
      localizedAlert('Saved', c.name + ' is now an emergency contact.');
    } catch {
      setSaving(false);
      setMErr('Could not save. Please try again.');
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    const qd = q.replace(/\D/g, '');
    return rows.filter((r) => r.name.toLowerCase().includes(q) || (qd.length > 0 && r.phone.includes(qd)));
  }, [rows, query]);

  const Header = (
    <View style={styles().header}>
      <Pressable style={styles().back} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={24} color={colors.ink} />
      </Pressable>
      <Text style={styles().headerTitle} numberOfLines={1} adjustsFontSizeToFit>Emergency Contacts</Text>
      <Pressable style={styles().helpBtn} onPress={() => navigation.navigate('Help')}>
        <Ionicons name="help-circle-outline" size={22} color={colors.ink} />
        <Text style={styles().helpText}>Help</Text>
      </Pressable>
    </View>
  );

  const Selected = picked.length > 0 && (
    <View style={styles().current}>
      <Text style={styles().currentSub}>
        Selected {picked.length} of {MAX_CONTACTS}
      </Text>
      <ScrollView style={styles().selectedList} nestedScrollEnabled>
        {picked.map((c) => (
          <View key={c.phone} style={styles().selectedRow}>
            <Ionicons name="shield-checkmark" size={20} color={colors.success} />
            <Text style={styles().currentName} numberOfLines={1} translate={false}>{c.name}</Text>
            <Pressable hitSlop={10} onPress={() => onRemove(c.phone)}>
              <Text style={styles().removeText}>Remove</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );

  // 1. Checking the permission
  if (mode === 'checking') {
    return (
      <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
        {Header}
        <View style={styles().center}>
          <ActivityIndicator color={colors.power} size="large" />
        </View>
      </View>
    );
  }

  // 2. Ask for permission, or permission blocked
  if (mode === 'ask' || mode === 'blocked') {
    const blocked = mode === 'blocked';
    return (
      <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
        {Header}
        <View style={styles().askWrap}>
          <View style={styles().askIcon}>
            <Ionicons name="people" size={64} color={colors.power} />
          </View>
          <Text style={styles().askTitle}>
            {blocked ? 'Contacts access is off' : 'Allow access to your contacts'}
          </Text>
          <Text style={styles().askText}>
            {blocked
              ? 'Turn on Contacts for YellaRide in your phone Settings, so you can pick emergency contacts.'
              : 'YellaRide uses your contacts only to let you choose people to share your ride with in an emergency. Your contacts are not uploaded.'}
          </Text>
          {denied && !blocked && (
            <Text style={styles().deniedText}>Access was not allowed. You can allow it, or enter a number instead.</Text>
          )}
        </View>

        <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
          {blocked ? (
            <Pressable style={styles().primary} onPress={() => Linking.openSettings()}>
              <Text style={styles().primaryText}>Open Settings</Text>
            </Pressable>
          ) : (
            <Pressable style={styles().primary} onPress={onAllow}>
              <Text style={styles().primaryText}>Allow contacts</Text>
            </Pressable>
          )}
          <Pressable style={styles().outline} onPress={() => setMode('manual')}>
            <Text style={styles().outlineText}>Enter a number instead</Text>
          </Pressable>
          <Pressable style={styles().later} onPress={() => navigation.goBack()}>
            <Text style={styles().laterText}>Not now</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // 3. Manual entry
  if (mode === 'manual') {
    return (
      <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
        {Header}
        <ScrollView ref={scroll} {...scrollProps} contentContainerStyle={[styles().manual, padding]}>
          <Text style={styles().manualTitle}>Add an emergency contact</Text>
          <Text style={styles().manualSub}>You can send your ride details to this person from Share trip.</Text>
          {Selected}

          <Text {...label(0)} style={styles().label}>Name</Text>
          <TextInput {...input(0)} keyboardAppearance={colors.scheme}
            style={[styles().input, !!mErr && styles().inputError]}
            placeholder="Contact name"
            placeholderTextColor={colors.muted}
            maxLength={40}
            value={mName}
            onChangeText={(t) => {
              setMName(t);
              setMErr('');
            }}
          />

          <Text {...label(1)} style={styles().label}>Mobile number</Text>
          <View style={[styles().input, styles().phoneRow, !!mErr && styles().inputError]}>
            <Text style={styles().prefix}>+91</Text>
            <TextInput {...input(1)} inputAccessoryViewID="emergencyPhone" keyboardAppearance={colors.scheme}
              style={styles().phoneInput}
              placeholder="10-digit number"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              maxLength={10}
              value={mPhone}
              onChangeText={(t) => {
                setMPhone(t.replace(/\D/g, ''));
                setMErr('');
              }}
            />
          </View>
          {!!mErr && <Text style={styles().error}>{mErr}</Text>}

          <Pressable style={[styles().primary, saving && styles().disabled]} onPress={onManualSave} disabled={saving}>
            {saving ? <ActivityIndicator color={colors.white} /> : <Text style={styles().primaryText}>Save contact</Text>}
          </Pressable>
          {hasPermission && (
            <Pressable style={styles().later} onPress={() => setMode('list')}>
              <Text style={styles().laterText}>Choose from contacts</Text>
            </Pressable>
          )}
        </ScrollView>
        <NumberPadDone id="emergencyPhone" />
      </View>
    );
  }

  // 4. Contact list
  return (
    <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
      {Header}

      <View style={styles().search}>
        <Ionicons name="search" size={22} color={colors.ink} />
        <TextInput keyboardAppearance={colors.scheme}
          style={styles().searchInput}
          placeholder="Search contacts"
          placeholderTextColor={colors.ink}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />
        {query.length > 0 && (
          <Pressable hitSlop={10} onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {Selected}

      <View style={styles().selectRow}>
        <Text style={styles().selectText}>Select up to {MAX_CONTACTS} contacts</Text>
        <Pressable hitSlop={8} onPress={() => setMode('manual')}>
          <Text style={styles().linkText}>Add number</Text>
        </Pressable>
      </View>

      {loadingList ? (
        <View style={styles().center}>
          <ActivityIndicator color={colors.power} size="large" />
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(r) => r.phone}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <Text style={styles().empty}>
              {rows.length === 0 ? 'No contacts with a mobile number were found.' : 'No contacts match your search.'}
            </Text>
          }
          renderItem={({ item }) => {
            const on = picked.some((p) => p.phone === item.phone);
            return (
              <Pressable style={styles().row} onPress={() => toggle(item)}>
                <View style={styles().avatar}>
                  <Text style={styles().avatarText} translate={false}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles().rowText}>
                  <Text style={styles().rowName} numberOfLines={1} translate={false}>{item.name}</Text>
                  <Text style={styles().rowSub} translate={false}>+91 {item.phone}</Text>
                </View>
                <Ionicons
                  name={on ? 'checkbox' : 'square-outline'}
                  size={30}
                  color={on ? colors.power : colors.ink}
                />
              </Pressable>
            );
          }}
        />
      )}

      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={[styles().primary, ((!picked.length && !savedCount) || saving) && styles().disabled]}
          onPress={onSave}
          disabled={(!picked.length && !savedCount) || saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles().primaryText}>{picked.length ? 'Save contacts (' + picked.length + ')' : savedCount ? 'Save changes' : 'Choose contacts'}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  helpBtn: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  helpText: { marginLeft: 6, fontSize: 15, fontWeight: '700', color: colors.ink },
  askWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  askIcon: {
    width: 130, height: 130, borderRadius: 65, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg,
  },
  askTitle: { fontSize: 24, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  askText: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 10, lineHeight: 22 },
  deniedText: { fontSize: 13, color: colors.danger, textAlign: 'center', marginTop: spacing.md },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  primary: { backgroundColor: colors.primary, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  disabled: { backgroundColor: colors.disabledSurface },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  outline: {
    marginTop: spacing.sm, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.power,
    paddingVertical: 14, alignItems: 'center',
  },
  outlineText: { color: colors.power, fontSize: 15, fontWeight: '700' },
  later: { alignItems: 'center', paddingVertical: spacing.md },
  laterText: { fontSize: 15, fontWeight: '700', color: colors.muted },
  manual: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  manualTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  manualSub: { fontSize: 14, color: colors.muted, marginTop: 6, marginBottom: spacing.sm },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink, marginTop: spacing.md, marginBottom: 6 },
  input: {
    minHeight: 52, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.md, fontSize: 16, color: colors.ink, justifyContent: 'center',
  },
  inputError: { borderColor: colors.danger },
  phoneRow: { flexDirection: 'row', alignItems: 'center' },
  prefix: { fontSize: 16, fontWeight: '700', color: colors.ink, marginRight: spacing.sm },
  phoneInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 12 },
  error: { fontSize: 12, color: colors.danger, marginTop: 6 },
  search: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: spacing.md, marginTop: spacing.xs,
    paddingHorizontal: spacing.md, minHeight: 56, borderRadius: 28, backgroundColor: colors.background,
  },
  searchInput: { flex: 1, marginLeft: spacing.md, fontSize: 17, fontWeight: '600', color: colors.ink },
  current: {
    marginHorizontal: spacing.md, marginTop: spacing.md,
    padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.successSurface,
  },
  selectedList: { maxHeight: 130 },
  selectedRow: { flexDirection: 'row', alignItems: 'center', minHeight: 36 },
  currentName: { flex: 1, marginHorizontal: spacing.sm, fontSize: 16, fontWeight: '800', color: colors.ink },
  currentSub: { fontSize: 12, color: colors.muted, marginBottom: 4 },
  removeText: { fontSize: 14, fontWeight: '700', color: colors.danger },
  selectRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, marginTop: spacing.md, marginBottom: spacing.xs,
  },
  selectText: { fontSize: 16, color: colors.muted },
  linkText: { fontSize: 15, fontWeight: '700', color: colors.power },
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, paddingHorizontal: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  avatar: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 22, fontWeight: '700', color: colors.ink },
  rowText: { flex: 1, marginHorizontal: spacing.md },
  rowName: { fontSize: 18, fontWeight: '800', color: colors.ink },
  rowSub: { fontSize: 16, color: colors.muted, marginTop: 2 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: spacing.xl, paddingHorizontal: spacing.lg },
}));
