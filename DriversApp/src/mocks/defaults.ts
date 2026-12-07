import { CoinState, Document, HotspotZone, StreakState } from '../types';

export const initialDocuments: Document[] = [
  {
    id: 'doc_licence',
    type: 'licence',
    titleKey: 'onboarding.docLicence',
    status: 'not_uploaded',
  },
  {
    id: 'doc_rc',
    type: 'rc',
    titleKey: 'onboarding.docRc',
    status: 'not_uploaded',
  },
  {
    id: 'doc_aadhaar',
    type: 'aadhaar',
    titleKey: 'onboarding.docAadhaar',
    status: 'not_uploaded',
  },
  {
    id: 'doc_pan',
    type: 'pan',
    titleKey: 'onboarding.docPan',
    status: 'not_uploaded',
  },
];

export const defaultHotspots: HotspotZone[] = [
  {
    id: 'hs_1',
    name: 'HITEC City Mindspace',
    multiplier: '1.4x',
    xPercent: 28,
    yPercent: 30,
    latitude: 17.4435,
    longitude: 78.3772,
  },
  {
    id: 'hs_2',
    name: 'Gachibowli Circle',
    multiplier: '1.3x',
    xPercent: 68,
    yPercent: 44,
    latitude: 17.4401,
    longitude: 78.3489,
  },
  {
    id: 'hs_3',
    name: 'Banjara Hills Rd 12',
    multiplier: '1.2x',
    xPercent: 48,
    yPercent: 68,
    latitude: 17.4156,
    longitude: 78.4347,
  },
];

export const defaultStreakState: StreakState = {
  currentStreak: 0,
  longestStreak: 0,
  lastQualifyingDate: null,
  nextMilestone: 10,
  reachedMilestones: [],
  todayQualified: false,
  optedIn: true,
  history: [],
};

export const defaultCoinState: CoinState = {
  eligibleKm: 0,
  coinBalance: 0,
  ledger: [],
};
