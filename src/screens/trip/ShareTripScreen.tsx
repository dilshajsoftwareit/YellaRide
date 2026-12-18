import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Share, Linking } from 'react-native';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getEmergencyContacts, type EmergencyContact } from '../../services/emergency';
import { getProfile } from '../../services/userProfile';
import { notify } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ShareTrip'>;

function mapLink(latitude: number, longitude: number): string {
  return 'https://www.google.com/maps/search/?api=1&query=' + latitude + ',' + longitude;
}

function timeNow(): string {
  const d = new Date();
  const h = d.getHours() % 12 || 12;
  const m = d.getMinutes();
  return h + ':' + (m < 10 ? '0' : '') + m + (d.getHours() >= 12 ? ' pm' : ' am');
}

// The phone's current position as a map link, or null if it is not available.
async function getLocationLink(): Promise<string | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;

    // Wait up to 8 seconds for a fresh position, then use a recent one.
    const fresh = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
    ]);
    const pos = fresh ?? (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }));
    return pos ? mapLink(pos.coords.latitude, pos.coords.longitude) : null;
  } catch (e) {
    return null;
  }
}

function askToSendWithoutLocation(): Promise<boolean> {
  return new Promise((resolve) => {
    localizedAlert(
      'Location not available',
      'Check that location is on and allowed. Send the trip details without your location?',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Send without it', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

export default function ShareTripScreen({ navigation, route }: Props) {
  useAppTheme();
  const { ride, rideId, driver } = route.params;
  const insets = useSafeAreaInsets();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [myName, setMyName] = useState('');
  // Which button is working: 'sms', 'other', or the phone number for WhatsApp.
  const [busy, setBusy] = useState<string | null>(null);

  // Reload on every visit, so newly saved contacts show straight away.
  useFocusEffect(
    useCallback(() => {
      getEmergencyContacts().then((list) => {
        setContacts(list);
        setSelected(list.map((c) => c.phone)); // everyone is selected to start with
        setLoaded(true);
      });
      getProfile().then((p) => setMyName(p.name));
    }, [])
  );

  const buildMessage = (locationLink: string | null) => {
    const lines = [
      (myName || 'I') + (myName ? ' is' : ' am') + ' on a YellaRide trip.',
      'Driver: ' + driver.name,
      'Vehicle: ' + driver.vehicleModel + ', ' + driver.plate,
      'Going to: ' + ride.destination.name,
      'Destination map: ' + mapLink(ride.destination.latitude, ride.destination.longitude),
    ];
    if (locationLink) lines.push('Location at ' + timeNow() + ': ' + locationLink);
    return lines.join('\n');
  };

  const toggle = (phone: string) =>
    setSelected((s) => (s.includes(phone) ? s.filter((x) => x !== phone) : [...s, phone]));

  // Gets the location, builds the message, then opens the chosen app.
  const send = async (key: string, open: (text: string) => Promise<unknown>) => {
    if (busy) return;
    setBusy(key);
    try {
      const link = await getLocationLink();
      if (!link && !(await askToSendWithoutLocation())) return;
      const res = (await open(buildMessage(link))) as { action?: string; result?: string } | undefined;
      const cancelled = !!res && (res.action === 'dismissedAction' || res.result === 'cancelled');
      if (!cancelled) {
        // In-app notification. Every share is a new one, so the key is unique.
        const via = key === 'sms' ? 'SMS' : key === 'other' ? 'another app' : 'WhatsApp';
        void notify({
          key: 'trip-shared:' + rideId + ':' + Date.now(),
          title: '📤 Trip shared',
          body: 'Trip details to ' + ride.destination.name + ' were shared by ' + via + '.',
          target: { type: 'none' },
        });
      }
    } catch (e) {
      console.log('Sharing failed:', e);
      localizedAlert('Could not share', 'Please try another option.');
    } finally {
      setBusy(null);
    }
  };

  const sendSms = () =>
    send('sms', async (text) => {
      if (!(await SMS.isAvailableAsync())) throw new Error('SMS is not available');
      return SMS.sendSMSAsync(selected.map((p) => '+91' + p), text);
    });

  const sendWhatsApp = (phone: string) =>
    send(phone, (text) => Linking.openURL('https://wa.me/91' + phone + '?text=' + encodeURIComponent(text)));

  const sendOther = () => send('other', (text) => Share.share({ message: text }));

  return (
    <View style={[styles().container, { paddingTop: insets.top + 12 }]}>
      <View style={styles().header}>
        <Text style={styles().title}>Share trip</Text>
        <Pressable hitSlop={12} onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={26} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={styles().trip}>
          <Text style={styles().name} numberOfLines={1} translate={false}>To {ride.destination.name}</Text>
          <Text style={styles().muted} translate={false}>
            {driver.name} {'\u00B7'} {driver.vehicleModel} {'\u00B7'} {driver.plate}
          </Text>
        </View>

        <View style={styles().sectionRow}>
          <Text style={styles().section}>Emergency contacts</Text>
          {contacts.length > 0 && (
            <Pressable hitSlop={10} onPress={() => navigation.navigate('EmergencyContacts')}>
              <Text style={styles().link}>Edit</Text>
            </Pressable>
          )}
        </View>

        {!loaded ? (
          <ActivityIndicator color={colors.power} />
        ) : contacts.length === 0 ? (
          <>
            <Text style={styles().muted}>No emergency contacts saved yet.</Text>
            <Pressable style={styles().button} onPress={() => navigation.navigate('EmergencyContacts')}>
              <Ionicons name="person-add-outline" size={20} color={colors.white} />
              <Text style={styles().buttonText}>Add emergency contacts</Text>
            </Pressable>
          </>
        ) : (
          <>
            {contacts.map((c) => {
              const on = selected.includes(c.phone);
              return (
                <View key={c.phone} style={styles().contact}>
                  <Pressable style={styles().pick} onPress={() => toggle(c.phone)}>
                    <Ionicons
                      name={on ? 'checkbox' : 'square-outline'}
                      size={26}
                      color={on ? colors.power : colors.muted}
                    />
                    <View style={styles().contactText}>
                      <Text style={styles().name} numberOfLines={1} translate={false}>{c.name}</Text>
                      <Text style={styles().muted} translate={false}>+91 {c.phone}</Text>
                    </View>
                  </Pressable>
                  <Pressable
                    style={styles().whatsapp}
                    accessibilityLabel={'Send on WhatsApp to ' + c.name}
                    onPress={() => sendWhatsApp(c.phone)}
                    disabled={!!busy}
                  >
                    {busy === c.phone ? (
                      <ActivityIndicator color={colors.success} />
                    ) : (
                      <Ionicons name="logo-whatsapp" size={26} color={colors.success} />
                    )}
                  </Pressable>
                </View>
              );
            })}
            <Pressable
              style={[styles().button, (!selected.length || !!busy) && styles().dim]}
              onPress={sendSms}
              disabled={!selected.length || !!busy}
            >
              {busy === 'sms' ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Ionicons name="chatbubble-outline" size={20} color={colors.white} />
                  <Text style={styles().buttonText}>Share trip details by SMS ({selected.length})</Text>
                </>
              )}
            </Pressable>
            <Text style={styles().note}>Tap a WhatsApp icon to send to one person on WhatsApp.</Text>
          </>
        )}

        <Text style={[styles().section, styles().other]}>Someone else</Text>
        <Pressable style={[styles().button, styles().outline, !!busy && styles().dim]} onPress={sendOther} disabled={!!busy}>
          {busy === 'other' ? (
            <ActivityIndicator color={colors.power} />
          ) : (
            <>
              <Ionicons name="share-social-outline" size={20} color={colors.power} />
              <Text style={[styles().buttonText, styles().outlineText]}>Share with other apps</Text>
            </>
          )}
        </Pressable>

        <Text style={styles().note}>
          This sends your location as it is now. Share again to send an update. Press Send in the app that opens.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink },
  trip: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.powerLight },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.lg },
  section: { fontSize: 16, fontWeight: '700', color: colors.ink, marginBottom: spacing.sm },
  other: { marginTop: spacing.lg },
  contact: {
    flexDirection: 'row', alignItems: 'center', minHeight: 64,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  pick: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  contactText: { flex: 1, marginHorizontal: spacing.sm },
  whatsapp: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
  link: { fontSize: 14, fontWeight: '700', color: colors.power },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 52,
    marginTop: spacing.sm, borderRadius: radius.button, backgroundColor: colors.power,
  },
  outline: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.power },
  dim: { opacity: 0.6 },
  buttonText: { marginLeft: 8, color: colors.white, fontSize: 16, fontWeight: '700' },
  outlineText: { color: colors.power },
  note: { fontSize: 13, color: colors.muted, marginTop: spacing.md, lineHeight: 19 },
}));