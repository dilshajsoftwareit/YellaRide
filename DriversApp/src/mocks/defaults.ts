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
    name: 'Madhurawada IT Park',
    multiplier: '1.4x',
    xPercent: 28,
    yPercent: 30,
    latitude: 17.789,
    longitude: 83.379,
  },
  {
    id: 'hs_2',
    name: 'Madhurawada Junction',
    multiplier: '1.3x',
    xPercent: 68,
    yPercent: 44,
    latitude: 17.803,
    longitude: 83.36,
  },
  {
    id: 'hs_3',
    name: 'Maharanipeta Main Road2',
    multiplier: '1.2x',
    xPercent: 48,
    yPercent: 68,
    latitude: 17.728,
    longitude: 83.305,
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
