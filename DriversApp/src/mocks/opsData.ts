import {
  AppNotification,
  ChatMessage,
  CoinState,
  EmergencyContact,
  Offer,
  Payout,
  ReferralRecord,
  Reward,
  Streak,
  StreakState,
  Ticket,
  WalletTx,
} from '../types';
import { addIndiaDays, toIndiaDay } from '../utils/streak';

export const demoWalletTransactions: WalletTx[] = [
  {
    id: 'tx_1',
    type: 'credit',
    category: 'ride_earning',
    title: 'Ride #901 • Siripuram',
    subtitle: 'UPI settlement • Net after fee',
    amount: 215,
    createdAt: '2026-11-25T08:38:00.000Z',
    rideId: 'ride_901',
  },
  {
    id: 'tx_2',
    type: 'credit',
    category: 'ride_earning',
    title: 'Ride #900 • Madhurawada',
    subtitle: 'Cash trip bonus adjustment',
    amount: 148,
    createdAt: '2026-11-25T06:58:00.000Z',
    rideId: 'ride_900',
  },
  {
    id: 'tx_3',
    type: 'credit',
    category: 'cancellation_fee',
    title: 'Cancellation fee #899',
    subtitle: 'Rider no-show credit',
    amount: 40,
    createdAt: '2026-11-24T17:18:00.000Z',
    rideId: 'ride_899',
  },
  {
    id: 'tx_4',
    type: 'debit',
    category: 'withdrawal',
    title: 'Instant UPI Payout',
    subtitle: 'ramesh.driver@okaxis',
    amount: 1200,
    createdAt: '2026-11-23T19:00:00.000Z',
  },
  {
    id: 'tx_5',
    type: 'credit',
    category: 'bonus',
    title: 'Peak Hour Quest Bonus',
    subtitle: '6 morning peak trips completed',
    amount: 350,
    createdAt: '2026-11-23T12:15:00.000Z',
  },
];

export const demoPayouts: Payout[] = [
  {
    id: 'pay_1',
    amount: 1200,
    destination: 'ramesh.driver@okaxis',
    status: 'completed',
    referenceId: 'UTR43289100421',
    createdAt: '2026-11-23T19:00:00.000Z',
  },
  {
    id: 'pay_2',
    amount: 2450,
    destination: 'ramesh.driver@okaxis',
    status: 'completed',
    referenceId: 'UTR43271009184',
    createdAt: '2026-11-20T18:45:00.000Z',
  },
];

export const demoStreak: Streak = {
  currentDays: 7,
  targetDays: 10,
  todayTrips: 5,
  todayGoalTrips: 8,
};

const todayIst = toIndiaDay(new Date());

export const demoStreakState: StreakState = {
  currentStreak: 7,
  longestStreak: 12,
  lastQualifyingDate: addIndiaDays(todayIst, -1),
  nextMilestone: 10,
  reachedMilestones: [],
  todayQualified: false,
  optedIn: true,
  history: [
    { date: addIndiaDays(todayIst, -10), ridesCompleted: 3, qualified: true },
    { date: addIndiaDays(todayIst, -9), ridesCompleted: 0, qualified: false },
    { date: addIndiaDays(todayIst, -8), ridesCompleted: 4, qualified: true },
    { date: addIndiaDays(todayIst, -7), ridesCompleted: 2, qualified: true },
    { date: addIndiaDays(todayIst, -6), ridesCompleted: 0, qualified: false, protectedDay: true },
    { date: addIndiaDays(todayIst, -5), ridesCompleted: 5, qualified: true },
    { date: addIndiaDays(todayIst, -4), ridesCompleted: 3, qualified: true },
    { date: addIndiaDays(todayIst, -3), ridesCompleted: 4, qualified: true },
    { date: addIndiaDays(todayIst, -2), ridesCompleted: 2, qualified: true },
    { date: addIndiaDays(todayIst, -1), ridesCompleted: 5, qualified: true },
  ],
};

export const demoCoinState: CoinState = {
  eligibleKm: 3.6,
  coinBalance: 3,
  ledger: [
    {
      id: 'coin_1',
      date: addIndiaDays(todayIst, -1),
      tripId: 'ride_901',
      km: 12.4,
      coins: 1,
    },
    {
      id: 'coin_2',
      date: addIndiaDays(todayIst, -2),
      tripId: 'ride_900',
      km: 11.2,
      coins: 1,
    },
    {
      id: 'coin_3',
      date: addIndiaDays(todayIst, -3),
      tripId: 'ride_896',
      km: 10.0,
      coins: 1,
    },
  ],
};

export const demoOffers: Offer[] = [
  {
    id: 'off_1',
    title: 'Morning Peak Boost',
    subtitle: 'Complete 6 rides between 7 AM – 11 AM in Madhurawada/Rushikonda',
    rewardAmount: 350,
    progress: 4,
    target: 6,
    expiresAt: '2026-11-25T11:00:00.000Z',
    category: 'peak_hour',
  },
  {
    id: 'off_2',
    title: 'Weekend 25-Trip Sprint',
    subtitle: 'Maintain ≥90% acceptance across 25 completed rides',
    rewardAmount: 1200,
    progress: 14,
    target: 25,
    expiresAt: '2026-11-29T23:59:00.000Z',
    category: 'weekend',
  },
];

export const demoRewards: Reward[] = [
  {
    id: 'rew_1',
    title: '5-Star Service Badge',
    description: '10 consecutive 5-star rider ratings',
    points: 200,
    amount: 150,
    claimed: false,
  },
];

export const demoReferrals: ReferralRecord[] = [
  {
    id: 'ref_1',
    friendName: 'Suresh Yadav',
    status: 'paid',
    earnedAmount: 500,
    date: '2026-11-12T10:00:00.000Z',
  },
  {
    id: 'ref_2',
    friendName: 'Mahesh Babu G',
    status: 'completed_trips',
    earnedAmount: 250,
    date: '2026-11-21T15:30:00.000Z',
  },
];

export const demoTickets: Ticket[] = [
  {
    id: 'tkt_301',
    subject: 'Toll charge missing on Airport drop',
    category: 'Fare & Payments',
    status: 'in_progress',
    createdAt: '2026-11-24T11:20:00.000Z',
    updatedAt: '2026-11-24T13:05:00.000Z',
    messages: [
      {
        id: 'm_1',
        sender: 'driver',
        text: 'NH-16 toll ₹60 was paid by me but not added to ride #885 fare.',
        createdAt: '2026-11-24T11:20:00.000Z',
      },
      {
        id: 'm_2',
        sender: 'support',
        text: 'Thanks Ramesh. Our fare ops team is verifying FASTag logs and will credit within 24h.',
        createdAt: '2026-11-24T13:05:00.000Z',
      },
    ],
  },
];

export const demoNotifications: AppNotification[] = [
  {
    id: 'not_1',
    title: 'Peak surge active in Madhurawada',
    body: '1.4x demand multiplier active near Rushikonda IT Park & Beach Road.',
    category: 'promo',
    read: false,
    createdAt: '2026-11-25T09:10:00.000Z',
  },
  {
    id: 'not_2',
    title: 'Instant payout settled',
    body: '₹1,200 transferred to ramesh.driver@okaxis.',
    category: 'payout',
    read: true,
    createdAt: '2026-11-23T19:01:00.000Z',
  },
];

export const demoEmergencyContacts: EmergencyContact[] = [
  { id: 'ec_1', name: 'Lakshmi Devi (Spouse)', phone: '9849011223', relation: 'Family' },
  { id: 'ec_2', name: 'Ravi Kumar (Brother)', phone: '9848077889', relation: 'Family' },
];


export const demoInitialChat: ChatMessage[] = [
  {
    id: 'chat_1',
    rideId: 'active',
    sender: 'rider',
    text: 'Hi! Waiting near APIIC Bus Stop.',
    createdAt: '2026-11-25T09:30:00.000Z',
    read: true,
  },
];
