import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from 'react';
import { ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, PanResponder, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { Place } from '../../data/places';
import { searchPlaces } from '../../services/places';
import { useRidePlan } from '../../context/RidePlanContext';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'AddStops'>;

// Page colour in dark theme (same as the top edge of footer-wave-dark.png).
const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];
type StopDraft = { id: string; place: Place | null; text: string };

// Same pictures as the other screens.
const planImages = {
  skyline: require('../../../assets/plan/offers-skyline-soft.png'),
  footer: require('../../../assets/plan/footer-wave.png'),
  footerDark: require('../../../assets/plan/footer-wave-dark.png'),
};

function DragHandle({ onRelease }: { onRelease: (dy: number) => void }) {
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 8,
    onPanResponderRelease: (_event, gesture) => onRelease(gesture.dy),
  }), [onRelease]);

  return (
    <View {...pan.panHandlers} style={styles().dragHandle} accessibilityLabel="Drag to reorder stop">
      <Ionicons name="reorder-three" size={22} color={colors.muted} />
    </View>
  );
}

function makeDraft(place: Place, index: number): StopDraft {
  return { id: `${place.id}-${index}`, place, text: place.address || place.name };
}

export default function AddStopsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const skylineW = Math.round(screenW * 0.6);
  const skylineH = Math.round(skylineW / 2.667);  // offers-skyline-soft.png is 1024x384
  const footerH = Math.round(screenW * 0.30);     // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988); // footer-wave.png is 815x410
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const { plan, setPlan } = useRidePlan();
  const nextId = useRef(plan.stops.length);
  const inputRefs = useRef<(ElementRef<typeof TextInput> | null)[]>([]);
  const [drafts, setDrafts] = useState<StopDraft[]>(() => (
    plan.stops.length
      ? plan.stops.map(makeDraft)
      : [{ id: 'draft-0', place: null, text: '' }]
  ));
  const [activeIndex, setActiveIndex] = useState(0);
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);

  const activeDraft = drafts[activeIndex];
  const query = activeDraft?.text.trim() ?? '';

  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRefs.current[0]?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  // Hide the footer picture while the keyboard is open so the suggestions keep their space.
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    const selection = plan.pendingStopSelection;
    if (!selection) return;
    const frame = requestAnimationFrame(() => {
      const stopIndex = Math.max(0, Math.min(2, selection.stopIndex));
      const nextDrafts = [...drafts];
      while (nextDrafts.length <= stopIndex) {
        nextDrafts.push({ id: `draft-${nextId.current++}`, place: null, text: '' });
      }
      nextDrafts[stopIndex] = {
        ...nextDrafts[stopIndex],
        place: selection.place,
        text: selection.place.address || selection.place.name,
      };
      setDrafts(nextDrafts);
      setActiveIndex(stopIndex);
      setResults([]);
      setSearching(false);
      setPlan((current) => ({
        ...current,
        stops: nextDrafts.flatMap((stop) => stop.place ? [stop.place] : []),
        pendingStopSelection: null,
      }));
    });
    return () => cancelAnimationFrame(frame);
  }, [drafts, plan.pendingStopSelection, setPlan]);

  useEffect(() => {
    if (
      !activeDraft
      || query.length < 2
      || (activeDraft.place && activeDraft.text === (activeDraft.place.address || activeDraft.place.name))
    ) return;
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const places = await searchPlaces(query);
        if (active) setResults(places);
      } catch (error) {
        if (active) {
          console.warn('Searching for a stop failed:', error);
          setResults([]);
        }
      } finally {
        if (active) setSearching(false);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeDraft, query]);

  const addStop = useCallback(() => {
    if (drafts.length >= 3) return;
    const index = drafts.length;
    setDrafts((current) => [...current, { id: `draft-${nextId.current++}`, place: null, text: '' }]);
    setActiveIndex(index);
    requestAnimationFrame(() => inputRefs.current[index]?.focus());
  }, [drafts.length]);

  const removeStop = (index: number) => {
    setDrafts((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setActiveIndex((current) => Math.max(0, Math.min(current > index ? current - 1 : current, drafts.length - 2)));
  };

  const moveStop = (index: number, dy: number) => {
    if (Math.abs(dy) < 20) return;
    const delta = Math.max(1, Math.round(Math.abs(dy) / 68)) * Math.sign(dy);
    const target = Math.max(0, Math.min(drafts.length - 1, index + delta));
    if (target === index) return;
    setDrafts((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setActiveIndex((current) => current === index ? target : current === target ? index : current);
  };

  const onStopTextChange = (index: number, text: string) => {
    setDrafts((current) => current.map((stop, itemIndex) => (
      itemIndex === index ? { ...stop, place: null, text } : stop
    )));
    setActiveIndex(index);
    setResults([]);
    setSearching(false);
  };

  const chooseStop = (place: Place) => {
    if (activeIndex >= drafts.length) return;
    setDrafts((current) => current.map((stop, index) => (
      index === activeIndex ? { ...stop, place, text: place.address || place.name } : stop
    )));
    setResults([]);
    setSearching(false);
  };

  const openMap = () => {
    let stopIndex = activeIndex;
    if (drafts.length === 0) {
      stopIndex = 0;
      setDrafts([{ id: `draft-${nextId.current++}`, place: null, text: '' }]);
      setActiveIndex(0);
    }
    const start = drafts[stopIndex]?.place
      ? { latitude: drafts[stopIndex].place!.latitude, longitude: drafts[stopIndex].place!.longitude }
      : plan.pickup
        ? { latitude: plan.pickup.latitude, longitude: plan.pickup.longitude }
        : { latitude: plan.drop?.latitude ?? 0, longitude: plan.drop?.longitude ?? 0 };
    console.debug('[RideStops] AddStops -> MapPin push', { stopIndex, start });
    navigation.push('MapPin', { start, target: 'ride-stop', stopIndex });
  };

  const canConfirm = drafts.every((stop) => stop.place !== null);
  const confirm = () => {
    if (!canConfirm) return;
    setPlan((current) => ({
      ...current,
      stops: drafts.flatMap((stop) => stop.place ? [stop.place] : []),
      pendingStopSelection: null,
    }));
    console.debug('[RideStops] AddStops confirmed; returning to RideSelection', {
      stops: drafts.flatMap((stop) => stop.place ? [stop.place] : []),
    });
    navigation.goBack();
  };

  const pickupAddress = plan.pickup?.address || plan.pickup?.name || 'Pickup location';
  const dropAddress = plan.drop?.address || plan.drop?.name || 'Drop location';

  return (
    <KeyboardAvoidingView
      style={styles().container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <LinearGradient
        colors={colors.scheme === 'dark' ? DARK_BG : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      {/* City skyline next to the back button (edges are faded inside the picture) */}
      {colors.scheme !== 'dark' && (
        <Image
        source={planImages.skyline}
        style={[styles().skyline, { top: insets.top + 64 - skylineH, width: skylineW, height: skylineH }]}
        resizeMode="cover"
        pointerEvents="none"
      />
      )}

      <View style={[styles().header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          style={styles().back}
          onPress={() => {
            console.debug('[RideStops] AddStops cancelled; returning to RideSelection');
            navigation.goBack();
          }}
          accessibilityRole="button"
          accessibilityLabel="Back to ride options"
        >
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView
        style={styles().routeScroll}
        contentContainerStyle={styles().routeContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles().routeRow}>
          <View style={styles().pickupMarker} />
          <View style={styles().placeField}>
            <Text style={styles().placeText} numberOfLines={1} ellipsizeMode="tail" translate={false}>
              {pickupAddress}
            </Text>
          </View>
          {drafts.length < 3 ? (
            <Pressable
              style={styles().addButton}
              onPress={addStop}
              accessibilityRole="button"
              accessibilityLabel="Add a stop"
            >
              <Ionicons name="add" size={24} color={colors.ink} />
            </Pressable>
          ) : <View style={styles().buttonSpacer} />}
        </View>
        {drafts.map((stop, index) => (
          <View key={stop.id}>
            <View style={styles().connector} />
            <View style={styles().routeRow}>
              <View style={styles().stopMarker}>
                <Ionicons name="add" size={14} color={colors.white} />
              </View>
              <View style={[styles().stopField, activeIndex === index && styles().stopFieldActive]}>
                <TextInput
                  ref={(ref) => { inputRefs.current[index] = ref; }}
                  style={styles().stopInput}
                  value={stop.text}
                  onFocus={() => {
                    setActiveIndex(index);
                    setResults([]);
                    setSearching(false);
                  }}
                  onChangeText={(text) => onStopTextChange(index, text)}
                  placeholder="Add a stop"
                  placeholderTextColor={colors.muted}
                  numberOfLines={1}
                  returnKeyType="search"
                  accessibilityLabel={`Stop ${index + 1} address`}
                />
                {stop.text ? (
                  <Pressable
                    hitSlop={8}
                    onPress={() => onStopTextChange(index, '')}
                    accessibilityRole="button"
                    accessibilityLabel={`Clear stop ${index + 1}`}
                  >
                    <Ionicons name="close-circle" size={19} color={colors.muted} />
                  </Pressable>
                ) : null}
                <DragHandle onRelease={(dy) => moveStop(index, dy)} />
              </View>
              <Pressable
                style={styles().removeButton}
                onPress={() => removeStop(index)}
                accessibilityRole="button"
                accessibilityLabel={`Remove stop ${index + 1}`}
              >
                <Ionicons name="close" size={21} color={colors.danger} />
              </Pressable>
            </View>
          </View>
        ))}
        <View style={styles().connector} />
        <View style={styles().routeRow}>
          <View style={styles().dropMarker}>
            <Ionicons name="arrow-down" size={14} color={colors.white} />
          </View>
          <View style={styles().placeField}>
            <Text style={styles().placeText} numberOfLines={1} ellipsizeMode="tail" translate={false}>
              {dropAddress}
            </Text>
          </View>
          <View style={styles().buttonSpacer} />
        </View>

        <Pressable
          style={styles().mapButton}
          onPress={openMap}
          accessibilityRole="button"
          accessibilityLabel="Choose a stop on the map"
        >
          <Ionicons name="location" size={18} color={colors.ink} />
          <Text style={styles().mapButtonText}>Map</Text>
        </Pressable>

        {searching ? <ActivityIndicator style={styles().searching} color={colors.power} /> : null}
        {results.length > 0 ? (
          <View style={styles().suggestions}>
            {results.map((place) => (
              <Pressable
                key={place.id}
                style={styles().suggestion}
                onPress={() => chooseStop(place)}
                accessibilityRole="button"
                accessibilityLabel={`Select ${place.name}`}
              >
                <Ionicons name="location-outline" size={20} color={colors.muted} />
                <View style={styles().suggestionCopy}>
                  <Text style={styles().suggestionName} numberOfLines={1} translate={false}>{place.name}</Text>
                  <Text style={styles().suggestionAddress} numberOfLines={1} ellipsizeMode="tail" translate={false}>{place.address}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles().hintArea} pointerEvents="none">
        <View style={styles().hintIllustration}>
          <Ionicons name="time-outline" size={48} color={colors.power} />
          <View style={styles().hintBadge}>
            <Ionicons name="pause" size={16} color={colors.white} />
          </View>
        </View>
        <Text style={styles().hintTitle}>You can take 5 min halts / stop</Text>
        <Text style={styles().hintText}>Please ensure small stops to avoid wait time fee</Text>
        <View style={styles().pageDots}>
          <View style={styles().pageDotActive} />
          <View style={styles().pageDot} />
          <View style={styles().pageDot} />
        </View>
      </View>

      <View style={styles().footer}>
        <Pressable
          style={[styles().confirmButton, !canConfirm && styles().confirmDisabled]}
          onPress={confirm}
          disabled={!canConfirm}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canConfirm }}
        >
          <Text style={[styles().confirmText, !canConfirm && styles().confirmTextDisabled]}>Confirm</Text>
        </Pressable>

        {/* Footer picture below the Confirm button (hidden while typing) */}
        {keyboardOpen ? (
          <View style={{ height: spacing.sm }} />
        ) : (
          <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
            <Image
              source={colors.scheme === 'dark' ? planImages.footerDark : planImages.footer}
              style={[styles().footerImage, { width: screenW, height: footerImgH }]}
              resizeMode="cover"
            />
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF4FF' },
  skyline: { position: 'absolute', right: 0 },
  header: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  back: { width: 42, height: 42, justifyContent: 'center' },
  routeScroll: {
    flexGrow: 0, maxHeight: '48%', marginHorizontal: spacing.md, borderRadius: 22, backgroundColor: colors.surface,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  routeContent: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  routeRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center' },
  pickupMarker: { width: 14, height: 14, borderRadius: 7, borderWidth: 4, borderColor: colors.success, marginHorizontal: 9 },
  stopMarker: { width: 22, height: 22, borderRadius: 5, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginHorizontal: 5 },
  dropMarker: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginHorizontal: 5 },
  connector: { height: 12, marginLeft: 15, borderLeftWidth: 1.5, borderColor: colors.border, borderStyle: 'dotted' },
  placeField: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 54, paddingHorizontal: spacing.sm, borderRadius: 18, backgroundColor: colors.powerLight },
  placeText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  addButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.xs },
  buttonSpacer: { width: 40, marginLeft: spacing.xs },
  stopField: { flex: 1, minWidth: 0, minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xs, borderWidth: 1.5, borderColor: 'transparent', borderRadius: 18, backgroundColor: colors.powerLight },
  stopFieldActive: { borderColor: colors.power, backgroundColor: colors.surface },
  stopInput: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 14, fontWeight: '600', paddingVertical: 8 },
  dragHandle: { width: 30, height: 42, alignItems: 'center', justifyContent: 'center' },
  removeButton: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  mapButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 42, paddingHorizontal: spacing.md, marginTop: spacing.sm, marginLeft: 36, borderRadius: radius.pill, backgroundColor: colors.powerLight },
  mapButtonText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  searching: { marginVertical: spacing.sm },
  suggestions: { marginTop: spacing.sm, borderRadius: 22, backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  suggestion: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  suggestionCopy: { flex: 1, minWidth: 0, marginLeft: spacing.sm },
  suggestionName: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  suggestionAddress: { color: colors.muted, fontSize: 12, marginTop: 2 },
  hintArea: { flex: 1, minHeight: 130, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  hintIllustration: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, marginBottom: spacing.md, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  hintBadge: { position: 'absolute', right: 12, top: 12, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  hintTitle: { color: colors.ink, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  hintText: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: spacing.xs },
  pageDots: { flexDirection: 'row', gap: 6, marginTop: spacing.md },
  pageDotActive: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.ink },
  pageDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  footer: { paddingTop: spacing.sm },
  footerWrap: { marginTop: spacing.md, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },
  confirmButton: { marginHorizontal: spacing.md, minHeight: 52, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.power },
  confirmDisabled: { backgroundColor: colors.disabledSurface },
  confirmText: { color: colors.white, fontSize: 16, fontWeight: '800' },
  confirmTextDisabled: { color: colors.muted },
}));