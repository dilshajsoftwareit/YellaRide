import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { Place } from '../../data/places';
import { searchPlaces } from '../../services/places';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'SavedPlaces'>;
type Slot = 'home' | 'work';

const SLOTS: { id: Slot; label: string; icon: keyof typeof Ionicons.glyphMap; key: string }[] = [
  { id: 'home', label: 'Home', icon: 'home-outline', key: 'savedHome' },
  { id: 'work', label: 'Work', icon: 'briefcase-outline', key: 'savedWork' },
];

export default function SavedPlacesScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [saved, setSaved] = useState<Record<Slot, Place | null>>({ home: null, work: null });
  const [editing, setEditing] = useState<Slot | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<Place | null>(null);
  const [locating, setLocating] = useState(false);

  // Local storage for now. Later: GET and POST /users/me/saved-places.
  useEffect(() => {
    (async () => {
      try {
        const home = await AsyncStorage.getItem('savedHome');
        const work = await AsyncStorage.getItem('savedWork');
        setSaved({
          home: home ? JSON.parse(home) : null,
          work: work ? JSON.parse(work) : null,
        });
      } catch (e) {
        console.log('Loading saved places failed:', e);
      }
    })();
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!editing || q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    let active = true;
    setSearching(true);
    const id = setTimeout(() => {
      searchPlaces(q)
        .then((r) => {
          if (active) setResults(r.slice(0, 8));
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .then(() => {
          if (active) setSearching(false);
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [query, editing]);

  const closeEditor = () => {
    setEditing(null);
    setQuery('');
    setResults([]);
    setPicked(null);
    Keyboard.dismiss();
  };

  const save = async (slot: Slot, place: Place | null) => {
    const key = slot === 'home' ? 'savedHome' : 'savedWork';
    try {
      if (place) await AsyncStorage.setItem(key, JSON.stringify(place));
      else await AsyncStorage.removeItem(key);
    } catch (e) {
      localizedAlert('Could not save', 'Please try again.');
      return;
    }
    setSaved((s) => ({ ...s, [slot]: place }));
    closeEditor();
  };

  const onRemove = (slot: Slot) =>
    localizedAlert('Remove ' + slot, 'Remove your saved ' + slot + ' address?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => save(slot, null) },
    ]);

  const pickPlace = (p: Place) => {
    setPicked(p);
    Keyboard.dismiss();
  };

  const fillFromGps = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        localizedAlert('Location is off', 'Allow location for YellaRide in your phone settings, or search for the place.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = pos.coords;
      let name = 'Current location';
      let address = '';
      try {
        const res = await Location.reverseGeocodeAsync({ latitude, longitude });
        const a = res[0];
        if (a) {
          name = a.name || a.street || a.district || name;
          address = [a.street, a.district, a.city, a.region, a.postalCode].filter(Boolean).join(', ');
        }
      } catch (e) {
        // keep the plain name
      }
      pickPlace({ id: 'gps-' + Date.now(), name, address, latitude, longitude });
    } catch (e) {
      localizedAlert('Could not get your location', 'Please try again, or search for the place.');
    } finally {
      setLocating(false);
    }
  };

  const slotInfo = SLOTS.find((s) => s.id === editing);
  const q = query.trim();

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => (editing ? closeEditor() : navigation.goBack())}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>{slotInfo ? 'Set ' + slotInfo.label.toLowerCase() + ' address' : 'Favourites'}</Text>
      </View>

      {editing && slotInfo ? (
        <View style={styles().content}>
          <TextInput keyboardAppearance={colors.scheme}
            style={styles().input}
            placeholder="Search a place"
            placeholderTextColor={colors.muted}
            autoFocus
            value={query}
            onChangeText={setQuery}
          />

          <Pressable style={styles().gpsRow} onPress={fillFromGps} disabled={locating}>
            {locating ? (
              <ActivityIndicator color={colors.power} />
            ) : (
              <Ionicons name="locate" size={22} color={colors.power} />
            )}
            <Text style={styles().gpsText}>Use current location</Text>
          </Pressable>

          {picked && (
            <View style={styles().pickedCard}>
              <View style={styles().pickedTop}>
                <Ionicons name="checkmark-circle" size={26} color={colors.success} />
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles().resultName} numberOfLines={1} translate={false}>{picked.name}</Text>
                  {picked.address ? <Text style={styles().resultAddr} numberOfLines={2} translate={false}>{picked.address}</Text> : null}
                </View>
              </View>
              <Pressable style={styles().saveBtn} onPress={() => save(editing, picked)}>
                <Text style={styles().saveText}>Save as {slotInfo.label}</Text>
              </Pressable>
            </View>
          )}

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {searching && <ActivityIndicator color={colors.power} style={{ marginTop: spacing.md }} />}
            {!searching && q.length >= 2 && results.length === 0 && (
              <Text style={styles().hint}>No places found. Try a different name.</Text>
            )}
            {!searching && q.length < 2 && !picked && (
              <Text style={styles().hint}>Type at least 2 letters, then tap a place to select it.</Text>
            )}
            {results.map((p) => {
              const on = picked?.id === p.id;
              return (
                <Pressable key={p.id} style={styles().result} onPress={() => pickPlace(p)}>
                  <Ionicons name={on ? 'radio-button-on' : 'location-outline'} size={20} color={on ? colors.power : colors.muted} />
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={styles().resultName} numberOfLines={1} translate={false}>{p.name}</Text>
                    <Text style={styles().resultAddr} numberOfLines={1} translate={false}>{p.address}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : (
        <View style={styles().content}>
          {SLOTS.map((s) => {
            const place = saved[s.id];
            return (
              <Pressable key={s.id} style={styles().card} onPress={() => setEditing(s.id)}>
                <View style={styles().iconBox}>
                  <Ionicons name={s.icon} size={24} color={colors.power} />
                </View>
                <View style={{ flex: 1, marginHorizontal: spacing.sm }}>
                  <Text style={styles().cardTitle}>{s.label}</Text>
                  <Text style={styles().cardSub} numberOfLines={1} translate={false}>
                    {place ? place.name : 'Tap to set ' + s.label.toLowerCase()}
                  </Text>
                  {place?.address ? <Text style={styles().cardAddr} numberOfLines={1} translate={false}>{place.address}</Text> : null}
                </View>
                {place ? (
                  <View style={styles().actions}>
                    <Ionicons name="create-outline" size={22} color={colors.power} />
                    <Pressable hitSlop={12} onPress={() => onRemove(s.id)} style={{ marginLeft: spacing.md }}>
                      <Ionicons name="trash-outline" size={22} color={colors.danger} />
                    </Pressable>
                  </View>
                ) : (
                  <Ionicons name="add-circle-outline" size={26} color={colors.power} />
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: colors.ink, marginLeft: 4 },
  content: { flex: 1, padding: spacing.lg },
  card: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginBottom: spacing.md,
    borderRadius: radius.card, borderWidth: 1.5, borderColor: colors.border,
  },
  iconBox: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  cardSub: { fontSize: 14, color: colors.ink, marginTop: 2 },
  cardAddr: { fontSize: 12, color: colors.muted, marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  input: {
    minHeight: 52, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.md, fontSize: 16, color: colors.ink,
  },
  gpsRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52, marginTop: spacing.xs },
  gpsText: { marginLeft: spacing.sm, fontSize: 15, fontWeight: '700', color: colors.power },
  pickedCard: {
    padding: spacing.md, marginBottom: spacing.sm, borderRadius: radius.card,
    borderWidth: 1.5, borderColor: colors.power, backgroundColor: colors.powerLight,
  },
  pickedTop: { flexDirection: 'row', alignItems: 'center' },
  saveBtn: {
    marginTop: spacing.md, backgroundColor: colors.power, borderRadius: radius.button,
    paddingVertical: 14, alignItems: 'center',
  },
  saveText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  hint: { textAlign: 'center', color: colors.muted, fontSize: 14, marginTop: spacing.lg },
  result: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  resultName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  resultAddr: { fontSize: 12, color: colors.muted, marginTop: 2 },
}));