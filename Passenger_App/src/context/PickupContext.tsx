import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { useAppTheme } from '../theme/ThemeProvider';

export type PickupSource = 'gps' | 'map' | 'search' | 'saved';

export type PickupLocation = {
  lat: number;
  lng: number;
  address: string;
  name?: string;
  area?: string;
  source: PickupSource;
  updatedAt: number;
};

export type PickupAddressStatus = 'idle' | 'resolving' | 'ready' | 'failed';

type PickupInput = Omit<PickupLocation, 'updatedAt'>;
type GeocodedAddress = Pick<PickupLocation, 'address' | 'name' | 'area'>;
type PickupContextValue = {
  pickup: PickupLocation | null;
  ready: boolean;
  addressStatus: PickupAddressStatus;
  setPickup: (pickup: PickupInput) => void;
  clearPickup: () => void;
  setAddressStatus: (status: PickupAddressStatus) => void;
  resolveAddress: (lat: number, lng: number) => Promise<GeocodedAddress>;
};

const STORAGE_PREFIX = 'pickupLocation:';
const ADDRESS_TIMEOUT_MS = 10000;
const ADDRESS_RETRY_DELAY_MS = 15000;
const addressCache = new Map<string, GeocodedAddress>();
const inFlightLookups = new Map<string, Promise<GeocodedAddress>>();
const PickupContext = createContext<PickupContextValue | null>(null);

function isPickupLocation(value: unknown): value is PickupLocation {
  if (!value || typeof value !== 'object') return false;
  const place = value as Partial<PickupLocation>;
  return Number.isFinite(place.lat)
    && Number.isFinite(place.lng)
    && typeof place.address === 'string'
    && typeof place.updatedAt === 'number'
    && ['gps', 'map', 'search', 'saved'].includes(place.source ?? '');
}

function coordinateKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

async function lookupAddress(lat: number, lng: number): Promise<GeocodedAddress> {
  const coords = { latitude: lat, longitude: lng };
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<Awaited<ReturnType<typeof Location.reverseGeocodeAsync>>>((_, reject) => {
    timeout = setTimeout(() => reject(new Error('Reverse geocoding timed out.')), ADDRESS_TIMEOUT_MS);
  });

  try {
    const results = await Promise.race([Location.reverseGeocodeAsync(coords), timeoutPromise]);
    const result = results[0];
    const name = result?.name || result?.street || undefined;
    const areaParts = [result?.district, result?.city, result?.region]
      .filter((part): part is string => !!part)
      .filter((part, index, parts) => parts.indexOf(part) === index);
    const addressParts = [result?.name, result?.street, ...areaParts]
      .filter((part): part is string => !!part)
      .filter((part, index, parts) => parts.indexOf(part) === index);
    return {
      address: addressParts.join(', '),
      name,
      area: areaParts.join(', ') || undefined,
    };
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function resolvePickupAddress(lat: number, lng: number): Promise<GeocodedAddress> {
  const key = coordinateKey(lat, lng);
  const cached = addressCache.get(key);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightLookups.get(key);
  if (pending) return pending;

  const lookup = lookupAddress(lat, lng)
    .then((result) => {
      if (result.address) {
        addressCache.set(key, result);
        if (addressCache.size > 40) {
          const oldestKey = addressCache.keys().next().value;
          if (oldestKey) addressCache.delete(oldestKey);
        }
      }
      return result;
    })
    .finally(() => inFlightLookups.delete(key));
  inFlightLookups.set(key, lookup);
  return lookup;
}

export function PickupProvider({ children }: PropsWithChildren) {
  const { userPhone, ready: identityReady } = useAppTheme();
  const [pickup, setPickupState] = useState<PickupLocation | null>(null);
  const pickupRef = useRef<PickupLocation | null>(null);
  const [ready, setReady] = useState(false);
  const [addressStatus, setAddressStatusState] = useState<PickupAddressStatus>('idle');
  const storageKey = useRef<string | null>(null);
  const pendingPickup = useRef<PickupLocation | null>(null);
  const hasPendingChange = useRef(false);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  const persist = useCallback((value: PickupLocation | null) => {
    const key = storageKey.current;
    if (!key) {
      pendingPickup.current = value;
      hasPendingChange.current = true;
      return;
    }
    writeQueue.current = writeQueue.current
      .then(async () => {
        if (value) await AsyncStorage.setItem(key, JSON.stringify(value));
        else await AsyncStorage.removeItem(key);
      })
      .catch((error: unknown) => {
        console.warn('Saving the pickup location failed:', error);
      });
  }, []);

  const setPickup = useCallback((input: PickupInput) => {
    const next: PickupLocation = { ...input, updatedAt: Date.now() };
    pickupRef.current = next;
    setPickupState(next);
    setAddressStatusState(next.address ? 'ready' : 'resolving');
    persist(next);
  }, [persist]);

  const clearPickup = useCallback(() => {
    pickupRef.current = null;
    setPickupState(null);
    setAddressStatusState('idle');
    persist(null);
  }, [persist]);

  const setAddressStatus = useCallback((status: PickupAddressStatus) => {
    setAddressStatusState(status);
  }, []);

  useEffect(() => {
    if (!identityReady) return;
    let active = true;
    const hydrate = async () => {
      const key = STORAGE_PREFIX + (userPhone ?? 'guest');
      const previousKey = storageKey.current;
      storageKey.current = null;
      if (previousKey && previousKey !== key) {
        pendingPickup.current = null;
        hasPendingChange.current = false;
      }
      try {
        const raw = await AsyncStorage.getItem(key);
        const saved: unknown = raw ? JSON.parse(raw) : null;
        const restored = hasPendingChange.current
          ? pendingPickup.current
          : isPickupLocation(saved) ? saved : null;
        if (!active) return;
        storageKey.current = key;
        pickupRef.current = restored;
        setPickupState(restored);
        setAddressStatusState(restored ? (restored.address ? 'ready' : 'resolving') : 'idle');
        setReady(true);
        if (hasPendingChange.current) persist(restored);
      } catch (error) {
        console.warn('Loading the saved pickup location failed:', error);
        if (!active) return;
        storageKey.current = key;
        const restored = hasPendingChange.current ? pendingPickup.current : null;
        pickupRef.current = restored;
        setPickupState(restored);
        setAddressStatusState(restored ? (restored.address ? 'ready' : 'resolving') : 'idle');
        setReady(true);
        if (hasPendingChange.current) persist(restored);
      }
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, [identityReady, persist, userPhone]);

  useEffect(() => {
    if (!pickup || pickup.address || addressStatus !== 'failed') return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const retry = async () => {
      try {
        const result = await resolvePickupAddress(pickup.lat, pickup.lng);
        if (!active) return;
        const current = pickupRef.current;
        if (!current || current.lat !== pickup.lat || current.lng !== pickup.lng || current.address) return;
        if (result.address) {
          const next: PickupLocation = { ...current, ...result, updatedAt: Date.now() };
          pickupRef.current = next;
          setPickupState(next);
          setAddressStatusState('ready');
          persist(next);
          return;
        }
      } catch (error) {
        if (!active) return;
        console.warn('Retrying reverse geocoding the pickup failed:', error);
      }
      if (active) timer = setTimeout(() => void retry(), ADDRESS_RETRY_DELAY_MS);
    };
    timer = setTimeout(() => void retry(), ADDRESS_RETRY_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [addressStatus, persist, pickup]);

  const value = useMemo(() => ({
    pickup,
    ready,
    addressStatus,
    setPickup,
    clearPickup,
    setAddressStatus,
    resolveAddress: resolvePickupAddress,
  }), [pickup, ready, addressStatus, setPickup, clearPickup, setAddressStatus]);

  return <PickupContext.Provider value={value}>{children}</PickupContext.Provider>;
}

export function usePickup() {
  const value = useContext(PickupContext);
  if (!value) throw new Error('usePickup must be used within PickupProvider');
  return value;
}
