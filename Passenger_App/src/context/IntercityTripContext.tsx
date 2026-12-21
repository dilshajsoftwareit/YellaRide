import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import type { IntercityLocation } from '../data/intercityLocations';

export type IntercityTripState = {
  pickup: IntercityLocation | null;
  destination: IntercityLocation | null;
  tripType: 'one-way' | 'round-trip';
  pickupMode: 'now' | 'reserved';
  reservedDate: string | null;
  reservedTime: string | null;
  returnDate: string | null;
  returnTime: string | null;
  passengers: number;
};

type IntercityTripContextValue = {
  trip: IntercityTripState;
  updateTrip: (changes: Partial<IntercityTripState>) => void;
  // Puts the trip back to a fresh start. keepPickup leaves the pickup in place.
  resetTrip: (options?: { keepPickup?: boolean }) => void;
};

const INITIAL_TRIP: IntercityTripState = {
  pickup: null,
  destination: null,
  tripType: 'one-way',
  pickupMode: 'now',
  reservedDate: null,
  reservedTime: null,
  returnDate: null,
  returnTime: null,
  passengers: 1,
};

const IntercityTripContext = createContext<IntercityTripContextValue | null>(null);

export function IntercityTripProvider({ children }: PropsWithChildren) {
  const [trip, setTrip] = useState(INITIAL_TRIP);

  const updateTrip = useCallback(
    (changes: Partial<IntercityTripState>) => setTrip((current) => ({ ...current, ...changes })),
    []
  );

  const resetTrip = useCallback(
    (options?: { keepPickup?: boolean }) =>
      setTrip((current) => ({ ...INITIAL_TRIP, pickup: options?.keepPickup ? current.pickup : null })),
    []
  );

  const value = useMemo(() => ({ trip, updateTrip, resetTrip }), [trip, updateTrip, resetTrip]);

  return <IntercityTripContext.Provider value={value}>{children}</IntercityTripContext.Provider>;
}

export function useIntercityTrip() {
  const context = useContext(IntercityTripContext);
  if (!context) throw new Error('useIntercityTrip must be used within IntercityTripProvider');
  return context;
}