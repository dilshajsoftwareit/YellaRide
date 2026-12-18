import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, Animated, Easing, Vibration, BackHandler, ActivityIndicator, Linking } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getEmergencyContacts, type EmergencyContact } from '../../services/emergency';
import { getProfile } from '../../services/userProfile';
import {
  buildSosMessage, callEmergency, getLocationNow, mapLink, openWhatsApp, sendSosSms, timeNow,
  type Coords, type SosTrip,
} from '../../services/sos';
import { notify } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'SosActive'>;
type Phase = 'ready' | 'holding' | 'sent';
type SmsStatus = 'waiting' | 'sent' | 'notsent';

const HOLD_SECONDS = 5;
const SIZE = 220;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export default function SosActiveScreen({ navigation, route }: Props) {
  useAppTheme();
  const params = route.params;
  const ride = params ? params.ride : undefined;
  const driver = params ? params.driver : undefined;
  // true when opened from Live Tracking: the countdown starts by itself
  const AUTO = !!(params && params.auto);
  const insets = useSafeAreaInsets();

  const [phase, setPhase] = useState<Phase>('ready');
  const phaseRef = useRef<Phase>('ready');
  const [secondsLeft, setSecondsLeft] = useState(HOLD_SECONDS);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const contactsRef = useRef<EmergencyContact[]>([]);
  const [name, setName] = useState('');
  const nameRef = useRef('');
  const [smsStatus, setSmsStatus] = useState<SmsStatus>('waiting');
  const [sending, setSending] = useState(false);
  const messageRef = useRef('');
  // One id for this SOS, so its "started" and "ended" notifications belong together.
  const [sosId] = useState(() => String(Date.now()));

  const [coords, setCoords] = useState<Coords | null>(null);
  const coordsRef = useRef<Coords | null>(null);
  const [address, setAddress] = useState('');
  const [updated, setUpdated] = useState('');
  const [locState, setLocState] = useState<'loading' | 'ok' | 'off'>('loading');

  const [progress] = useState(() => new Animated.Value(0));
  const anim = useRef<Animated.CompositeAnimation | null>(null);

  const trip = useMemo<SosTrip | undefined>(
    () => ride && driver
      ? {
          driverName: driver.name,
          vehicle: driver.vehicleModel,
          plate: driver.plate,
          destination: ride.destination.name,
        }
      : undefined,
    [driver, ride],
  );

  const updatePhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  // Reload contacts every time the screen is shown, so newly saved ones appear.
  useFocusEffect(
    useCallback(() => {
      getEmergencyContacts().then((list) => {
        contactsRef.current = list;
        setContacts(list);
      });
      getProfile().then((p) => {
        nameRef.current = p.name;
        setName(p.name);
      });
    }, [])
  );

  // Live location, updated about every 5 seconds while this screen is open.
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    let lastGeocode = 0;
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) {
          setLocState('off');
          return;
        }
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 5 },
          async (pos) => {
            if (cancelled) return;
            const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
            coordsRef.current = c;
            setCoords(c);
            setLocState('ok');
            setUpdated(timeNow());
            if (Date.now() - lastGeocode > 20000) {
              lastGeocode = Date.now();
              try {
                const res = await Location.reverseGeocodeAsync(c);
                const a = res[0];
                if (a && !cancelled) {
                  const parts = [a.name, a.street, a.district, a.city].filter(Boolean) as string[];
                  setAddress(Array.from(new Set(parts)).join(', '));
                }
              } catch (e) {
                // keep the last address
              }
            }
          }
        );
        if (cancelled && sub) sub.remove();
      } catch (e) {
        setLocState('off');
      }
    })();
    return () => {
      cancelled = true;
      if (sub) sub.remove();
    };
  }, []);

  // Countdown number inside the ring.
  useEffect(() => {
    let last = HOLD_SECONDS;
    const id = progress.addListener(({ value }) => {
      const s = Math.max(0, Math.ceil(HOLD_SECONDS * (1 - value)));
      if (s !== last) {
        last = s;
        setSecondsLeft(s);
      }
    });
    return () => progress.removeListener(id);
  }, [progress]);

  const onCall = useCallback(async () => {
    const ok = await callEmergency();
    if (!ok) localizedAlert('Call 112', 'Could not start the call. Please dial 112 on your phone.');
  }, []);

  // Sends the alert: SMS to every contact, or the share sheet if there are none.
  const sendAlert = useCallback(async () => {
    setSending(true);
    const pos = coordsRef.current ?? (await getLocationNow());
    const text = buildSosMessage({ name: nameRef.current, coords: pos, trip });
    messageRef.current = text;
    // Later: POST /sos with the live location (the server alerts the contacts).
    const phones = contactsRef.current.map((c) => c.phone);
    const res = await sendSosSms(phones, text);
    setSmsStatus(res === 'cancelled' ? 'notsent' : 'sent');
    setSending(false);
  }, [trip]);

  // The alert goes out, then the dialler opens with 112 (even if the SMS was not sent).
  const runAlert = useCallback(async () => {
    await sendAlert();
    await onCall();
  }, [onCall, sendAlert]);

  const trigger = useCallback(() => {
    if (phaseRef.current === 'sent') return;
    updatePhase('sent');
    Vibration.vibrate(500);
    // In-app notification: the SOS has started.
    void notify({
      key: 'sos-started:' + sosId,
      title: '🚨 SOS started',
      body: 'Your SOS was triggered. Your emergency contacts are being alerted and 112 is being dialled.',
      target: { type: 'none' },
    });
    runAlert();
  }, [runAlert, sosId, updatePhase]);

  const startCountdown = useCallback(() => {
    if (phaseRef.current !== 'ready') return;
    updatePhase('holding');
    setSecondsLeft(HOLD_SECONDS);
    progress.setValue(0);
    Vibration.vibrate(40);
    anim.current = Animated.timing(progress, {
      toValue: 1,
      duration: HOLD_SECONDS * 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    anim.current.start(({ finished }) => {
      if (finished) trigger();
    });
  }, [progress, trigger, updatePhase]);

  // From Live Tracking the countdown starts by itself. Leaving the screen stops it.
  useEffect(() => {
    if (AUTO) startCountdown();
    return () => {
      if (anim.current) anim.current.stop();
    };
  }, [AUTO, startCountdown]);

  // Hold the ring (opened from the Safety toolkit).
  const onPressIn = () => {
    if (AUTO) return;
    startCountdown();
  };

  const onPressOut = () => {
    if (AUTO || phaseRef.current !== 'holding') return;
    if (anim.current) anim.current.stop();
    progress.setValue(0);
    setSecondsLeft(HOLD_SECONDS);
    updatePhase('ready');
  };

  const onSendNow = () => {
    if (anim.current) anim.current.stop();
    progress.setValue(1);
    trigger();
  };

  const onCancelAuto = () => {
    if (anim.current) anim.current.stop();
    navigation.goBack();
  };

  const onWhatsApp = async (phone: string) => {
    try {
      const text =
        messageRef.current ||
        buildSosMessage({ name: nameRef.current, coords: coordsRef.current, trip });
      await openWhatsApp(phone, text);
    } catch (e) {
      localizedAlert('WhatsApp', 'Could not open WhatsApp.');
    }
  };

  const onSafe = useCallback(() => {
    if (phaseRef.current === 'sent') {
      localizedAlert('I am safe', 'End this alert?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'I am safe',
          onPress: () => {
            // In-app notification: the SOS has ended.
            void notify({
              key: 'sos-ended:' + sosId,
              title: '✅ SOS ended',
              body: 'You marked yourself safe.',
              target: { type: 'none' },
            });
            navigation.goBack();
          },
        },
      ]);
    } else {
      navigation.goBack();
    }
  }, [navigation, sosId]);

  // The back button asks first once the alert has gone out.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phaseRef.current === 'sent') {
        onSafe();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [onSafe]);

  const dashOffset = progress.interpolate({ inputRange: [0, 1], outputRange: [C, 0] });
  const sent = phase === 'sent';
  const counting = AUTO && phase === 'holding';

  const title = sent
    ? 'Alert sent'
    : counting
    ? 'Sending SOS in ' + secondsLeft + '...'
    : phase === 'holding'
    ? 'Keep holding...'
    : 'Hold to send alert';

  const subtitle = sent
    ? 'Your emergency contacts have your live location. Opening the dialler for 112.'
    : counting
    ? 'Your emergency contacts will get your live location and 112 will be dialled. Tap Cancel if this was a mistake.'
    : 'Hold the button for ' + HOLD_SECONDS + ' seconds to alert your emergency contacts and call 112.';

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        {sent ? (
          <View style={styles().headerSide} />
        ) : (
          <Pressable style={styles().headerSide} hitSlop={10} onPress={() => navigation.goBack()}>
            <Ionicons name="close" size={28} color={colors.white} />
          </Pressable>
        )}
        <Text style={styles().headerTitle}>Emergency SOS</Text>
        <View style={styles().headerSide} />
      </View>

      <ScrollView contentContainerStyle={styles().content} showsVerticalScrollIndicator={false}>
        <Text style={styles().title}>{title}</Text>
        <Text style={styles().sub}>{subtitle}</Text>

        <View style={styles().ringWrap}>
          <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
            <Circle
              cx={SIZE / 2} cy={SIZE / 2} r={R}
              stroke="rgba(255,255,255,0.3)" strokeWidth={STROKE} fill="none"
            />
            <AnimatedCircle
              cx={SIZE / 2} cy={SIZE / 2} r={R}
              stroke={colors.white} strokeWidth={STROKE} fill="none"
              strokeDasharray={C}
              strokeDashoffset={sent ? 0 : dashOffset}
              strokeLinecap="round"
              rotation="-90"
              origin={SIZE / 2 + ',' + SIZE / 2}
            />
          </Svg>
          <Pressable
            style={styles().ringButton}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            disabled={sent || AUTO}
            accessibilityRole="button"
            accessibilityLabel="SOS"
            accessibilityHint="Hold for 5 seconds to send an alert to your emergency contacts"
          >
            {sent ? (
              <Ionicons name="checkmark" size={84} color={colors.danger} />
            ) : phase === 'holding' ? (
              <Text style={styles().count}>{secondsLeft}</Text>
            ) : (
              <Text style={styles().sosText}>SOS</Text>
            )}
          </Pressable>
        </View>

        {counting ? (
          <View style={styles().autoBtns}>
            <Pressable style={styles().sendNow} onPress={onSendNow}>
              <Ionicons name="send" size={20} color={colors.danger} />
              <Text style={styles().sendNowText}>Send now</Text>
            </Pressable>
            <Pressable style={styles().cancelBtn} onPress={onCancelAuto}>
              <Text style={styles().cancelText}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles().call} onPress={onCall}>
            <Ionicons name="call" size={22} color={colors.danger} />
            <Text style={styles().callText}>Call 112</Text>
          </Pressable>
        )}

        {sent && sending && (
          <View style={styles().sendingRow}>
            <ActivityIndicator color={colors.white} />
            <Text style={styles().sendingText}>Opening your message...</Text>
          </View>
        )}

        {/* Live location */}
        <View style={styles().card}>
          <View style={styles().cardHead}>
            <Ionicons name="location" size={22} color={colors.white} />
            <Text style={styles().cardTitle}>Your live location</Text>
          </View>
          {locState === 'loading' && <Text style={styles().cardText}>Finding your location...</Text>}
          {locState === 'off' && (
            <>
              <Text style={styles().cardText}>
                Location is off. Turn it on so your contacts can find you.
              </Text>
              <Pressable style={styles().smallBtn} onPress={() => Linking.openSettings()}>
                <Text style={styles().smallBtnText}>Open Settings</Text>
              </Pressable>
            </>
          )}
          {locState === 'ok' && coords && (
            <>
              <Text style={styles().cardText}>
                {address || coords.latitude.toFixed(5) + ', ' + coords.longitude.toFixed(5)}
              </Text>
              <Text style={styles().cardSub}>Updated {updated}</Text>
              <Pressable
                style={styles().smallBtn}
                onPress={() => Linking.openURL(mapLink(coords.latitude, coords.longitude))}
              >
                <Text style={styles().smallBtnText}>Open in Maps</Text>
              </Pressable>
            </>
          )}
        </View>

        {/* Trip */}
        {trip && (
          <View style={styles().card}>
            <View style={styles().cardHead}>
              <Ionicons name="car" size={22} color={colors.white} />
              <Text style={styles().cardTitle}>Your trip</Text>
            </View>
            <Text style={styles().cardText} translate={false}>
              {trip.driverName} {'\u2022'} {trip.vehicle} {'\u2022'} {trip.plate}
            </Text>
            <Text style={styles().cardSub}>Going to {trip.destination}</Text>
          </View>
        )}

        {/* Contacts */}
        <View style={styles().card}>
          <View style={styles().cardHead}>
            <Ionicons name="people" size={22} color={colors.white} />
            <Text style={styles().cardTitle}>
              {sent ? 'Contacts notified' : 'Contacts we will alert'}
            </Text>
          </View>

          {contacts.length === 0 ? (
            <>
              <Text style={styles().cardText}>
                You have no emergency contacts. Add one so we can alert them.
              </Text>
              <Pressable style={styles().smallBtn} onPress={() => navigation.navigate('EmergencyContacts')}>
                <Text style={styles().smallBtnText}>Add emergency contacts</Text>
              </Pressable>
            </>
          ) : (
            contacts.map((c) => (
              <View key={c.phone} style={styles().contact}>
                <View style={styles().avatar}>
                  <Text style={styles().avatarText} translate={false}>{c.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles().contactText}>
                  <Text style={styles().contactName} numberOfLines={1} translate={false}>{c.name}</Text>
                  <Text style={styles().cardSub} translate={false}>+91 {c.phone}</Text>
                </View>
                <View style={styles().chip}>
                  <Text style={styles().chipText}>
                    {!sent
                      ? 'Ready'
                      : smsStatus === 'sent'
                      ? 'Alert sent'
                      : smsStatus === 'notsent'
                      ? 'Not sent'
                      : 'Sending...'}
                  </Text>
                </View>
                {sent && (
                  <Pressable
                    style={styles().wa}
                    hitSlop={8}
                    accessibilityLabel={'Send on WhatsApp to ' + c.name}
                    onPress={() => onWhatsApp(c.phone)}
                  >
                    <Ionicons name="logo-whatsapp" size={26} color={colors.white} />
                  </Pressable>
                )}
              </View>
            ))
          )}

          {sent && smsStatus === 'notsent' && !sending && (
            <Pressable style={styles().smallBtn} onPress={sendAlert}>
              <Text style={styles().smallBtnText}>Send again</Text>
            </Pressable>
          )}
          {sent && smsStatus === 'sent' && (
            <Text style={styles().cardSub}>Check your messages app to make sure the alert went out.</Text>
          )}
        </View>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={styles().safe} onPress={onSafe}>
          <Ionicons name="shield-checkmark" size={22} color={colors.success} />
          <Text style={styles().safeText}>I am safe</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#C62828' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  headerSide: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', color: colors.white },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, alignItems: 'center' },
  title: { fontSize: 28, fontWeight: '800', color: colors.white, marginTop: spacing.md, textAlign: 'center' },
  sub: { fontSize: 15, color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginTop: 6, lineHeight: 22 },
  ringWrap: {
    width: SIZE, height: SIZE, marginTop: spacing.lg, alignItems: 'center', justifyContent: 'center',
  },
  ringButton: {
    width: SIZE - 40, height: SIZE - 40, borderRadius: (SIZE - 40) / 2, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', elevation: 8,
  },
  sosText: { fontSize: 44, fontWeight: '800', color: colors.danger },
  count: { fontSize: 72, fontWeight: '800', color: colors.danger },
  autoBtns: { alignSelf: 'stretch', marginTop: spacing.lg },
  sendNow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 56,
    borderRadius: radius.button, backgroundColor: colors.surface,
  },
  sendNowText: { marginLeft: 8, fontSize: 18, fontWeight: '800', color: colors.danger },
  cancelBtn: {
    alignItems: 'center', justifyContent: 'center', minHeight: 52, marginTop: spacing.sm,
    borderRadius: radius.button, borderWidth: 2, borderColor: colors.white,
  },
  cancelText: { fontSize: 17, fontWeight: '800', color: colors.white },
  call: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', minHeight: 56,
    marginTop: spacing.lg, borderRadius: radius.button, backgroundColor: colors.surface,
  },
  callText: { marginLeft: 8, fontSize: 18, fontWeight: '800', color: colors.danger },
  sendingRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  sendingText: { marginLeft: 8, color: colors.white, fontSize: 14, fontWeight: '600' },
  card: {
    alignSelf: 'stretch', marginTop: spacing.md, padding: spacing.md, borderRadius: radius.card,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  cardTitle: { marginLeft: 8, fontSize: 16, fontWeight: '800', color: colors.white },
  cardText: { fontSize: 15, color: colors.white, lineHeight: 22 },
  cardSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  smallBtn: {
    alignSelf: 'flex-start', marginTop: spacing.sm, minHeight: 40, paddingHorizontal: spacing.md,
    borderRadius: 20, borderWidth: 1.5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  smallBtnText: { fontSize: 14, fontWeight: '700', color: colors.white },
  contact: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: colors.white },
  contactText: { flex: 1, marginHorizontal: spacing.sm },
  contactName: { fontSize: 16, fontWeight: '700', color: colors.white },
  chip: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.22)' },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.white },
  wa: { width: 40, height: 40, marginLeft: 6, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  safe: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 56,
    borderRadius: radius.button, backgroundColor: colors.surface,
  },
  safeText: { marginLeft: 8, fontSize: 18, fontWeight: '800', color: colors.success },
}));