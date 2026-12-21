import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { COUPONS } from './paymentPrefs';

// A coupon from the list, plus optional fields the backend can send later.
export type Offer = (typeof COUPONS)[number] & {
  active?: boolean;
  startsAt?: string;
  expiresAt?: string;
};

// Today the offers come from the local list in paymentPrefs.
// When the backend is ready, change only the body of this function to call the API.
export async function fetchOffers(): Promise<Offer[]> {
  return COUPONS as Offer[];
}

// The offer is switched on and today is inside its dates.
export function isOfferLive(offer: Offer, now = Date.now()): boolean {
  if (offer.active === false) return false;
  if (offer.startsAt && Date.parse(offer.startsAt) > now) return false;
  if (offer.expiresAt && Date.parse(offer.expiresAt) <= now) return false;
  return true;
}

// The offer is live and the ride is big enough to use it.
export function isOfferApplicable(offer: Offer, fare: number, now = Date.now()): boolean {
  if (!isOfferLive(offer, now)) return false;
  if (!(fare > 0)) return false;
  return fare >= offer.minFare;
}

// The offers this ride can use right now. Refreshes when the screen comes back
// into view, when the fare changes, and once a minute so expired offers drop out.
export function useApplicableOffers(fare: number): Offer[] {
  const [all, setAll] = useState<Offer[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchOffers()
        .then((list) => { if (active) setAll(list); })
        .catch(() => { if (active) setAll([]); });
      return () => { active = false; };
    }, [])
  );

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  return useMemo(() => all.filter((o) => isOfferApplicable(o, fare, now)), [all, fare, now]);
}