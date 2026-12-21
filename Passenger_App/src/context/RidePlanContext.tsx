import { createContext, useContext, useMemo, useState, type Dispatch, type PropsWithChildren, type SetStateAction } from 'react';
import type { Place } from '../data/places';

export type RidePlan = {
  pickup: Place | null;
  stops: Place[];
  drop: Place | null;
  selectedRideId: string | null;
  pendingStopSelection: { stopIndex: number; place: Place } | null;
};

type RidePlanContextValue = {
  plan: RidePlan;
  setPlan: Dispatch<SetStateAction<RidePlan>>;
};

const EMPTY_PLAN: RidePlan = {
  pickup: null,
  stops: [],
  drop: null,
  selectedRideId: null,
  pendingStopSelection: null,
};

const RidePlanContext = createContext<RidePlanContextValue | null>(null);

export function RidePlanProvider({ children }: PropsWithChildren) {
  const [plan, setPlan] = useState<RidePlan>(EMPTY_PLAN);
  const value = useMemo(() => ({ plan, setPlan }), [plan]);
  return <RidePlanContext.Provider value={value}>{children}</RidePlanContext.Provider>;
}

export function useRidePlan() {
  const value = useContext(RidePlanContext);
  if (!value) throw new Error('useRidePlan must be used within RidePlanProvider');
  return value;
}
