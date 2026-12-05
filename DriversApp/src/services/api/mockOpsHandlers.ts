import {
  demoCoinState,
  demoEmergencyContacts,
  demoInitialChat,
  demoNotifications,
  demoOffers,
  demoPayouts,
  demoReferrals,
  demoRewards,
  demoStreak,
  demoStreakState,
  demoTickets,
  demoWalletTransactions,
} from '../../mocks/data';
import {
  AppNotification,
  ChatMessage,
  CoinState,
  EmergencyContact,
  Payout,
  Ride,
  StreakState,
  Ticket,
  WalletTx,
} from '../../types';
import { accrueCoins, applyCompletedRide, toIndiaDay } from '../../utils/streak';
import { createUniqueId } from '../../utils/id';
import { BackendAdapter } from './types';

export interface MockLedgerState {
  walletBalance: number;
  transactions: WalletTx[];
  payouts: Payout[];
  streakState: StreakState;
  coinState: CoinState;
}

export function createMockOpsHandlers(
  latency: (ms?: number) => Promise<void>,
  ledger: MockLedgerState,
): Pick<BackendAdapter, 'wallet' | 'rewards' | 'safety' | 'support' | 'chat' | 'notifications'> {
  let contactsState: EmergencyContact[] = [...demoEmergencyContacts];
  let ticketsState: Ticket[] = [...demoTickets];
  let notificationsState: AppNotification[] = [...demoNotifications];
  const chatMap = new Map<string, ChatMessage[]>();

  return {
    wallet: {
      async getWalletSummary() {
        await latency(100);
        return {
          balance: ledger.walletBalance,
          transactions: [...ledger.transactions],
          payouts: [...ledger.payouts],
        };
      },
      async addFunds(amount, methodLabel) {
        await latency(140);
        if (!Number.isFinite(amount) || amount <= 0) {
          throw new Error('INVALID_AMOUNT');
        }
        ledger.walletBalance = Number((ledger.walletBalance + amount).toFixed(2));
        const tx: WalletTx = {
          id: createUniqueId('tx'),
          type: 'credit',
          category: 'topup',
          title: 'Added Money to Wallet',
          subtitle: methodLabel,
          amount,
          createdAt: new Date().toISOString(),
        };
        ledger.transactions = [tx, ...ledger.transactions];
        return { balance: ledger.walletBalance, transaction: tx };
      },
      async withdrawFunds(amount, destination) {
        await latency(180);
        if (amount > ledger.walletBalance) {
          throw new Error('INSUFFICIENT_BALANCE');
        }
        ledger.walletBalance -= amount;
        const payout: Payout = {
          id: createUniqueId('pay'),
          amount,
          destination,
          status: 'processing',
          referenceId: `UTR${Math.floor(10000000000 + Math.random() * 89999999999)}`,
          createdAt: new Date().toISOString(),
        };
        const tx: WalletTx = {
          id: createUniqueId('tx'),
          type: 'debit',
          category: 'withdrawal',
          title: 'Instant Payout',
          subtitle: destination,
          amount,
          createdAt: payout.createdAt,
        };
        ledger.payouts = [payout, ...ledger.payouts];
        ledger.transactions = [tx, ...ledger.transactions];
        return { payout, transaction: tx };
      },
    },
    rewards: {
      async getRewardsData() {
        await latency(100);
        return {
          streak: {
            ...demoStreak,
            currentDays: ledger.streakState.currentStreak,
            targetDays: ledger.streakState.nextMilestone ?? 30,
          },
          offers: [...demoOffers],
          rewards: [...demoRewards],
          referrals: [...demoReferrals],
        };
      },
      async getStreakState() {
        await latency(100);
        return {
          ...ledger.streakState,
          history: ledger.streakState.history.map((h) => ({ ...h })),
        };
      },
      async getCoinLedger() {
        await latency(100);
        return {
          ...ledger.coinState,
          ledger: ledger.coinState.ledger.map((l) => ({ ...l })),
        };
      },
      async setStreakOptIn(optedIn) {
        await latency(80);
        ledger.streakState = { ...ledger.streakState, optedIn };
        return {
          ...ledger.streakState,
          history: ledger.streakState.history.map((h) => ({ ...h })),
        };
      },
    },
    safety: {
      async triggerSos(_rideId, _coords) {
        await latency(100);
        return { incidentId: createUniqueId('SOS') };
      },
      async shareLiveTrip(rideId) {
        await latency(60);
        return { shareUrl: `https://track.yellaride.demo/trip/${rideId}` };
      },
      async getEmergencyContacts() {
        await latency(60);
        return [...contactsState];
      },
      async saveEmergencyContact(contact) {
        await latency(80);
        const exists = contactsState.some((c) => c.id === contact.id);
        contactsState = exists
          ? contactsState.map((c) => (c.id === contact.id ? contact : c))
          : [...contactsState, contact];
        return [...contactsState];
      },
      async deleteEmergencyContact(contactId) {
        await latency(60);
        contactsState = contactsState.filter((c) => c.id !== contactId);
        return [...contactsState];
      },
      async reportSafetyIssue(_subject, _description) {
        await latency(100);
        return { reportId: createUniqueId('SAF') };
      },
    },
    support: {
      async getTickets() {
        await latency(80);
        return [...ticketsState];
      },
      async createTicket(subject, category, message) {
        await latency(120);
        const ticket: Ticket = {
          id: createUniqueId('tkt'),
          subject,
          category,
          status: 'open',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          messages: [
            {
              id: createUniqueId('msg'),
              sender: 'driver',
              text: message,
              createdAt: new Date().toISOString(),
            },
          ],
        };
        ticketsState = [ticket, ...ticketsState];
        return ticket;
      },
      async replyTicket(ticketId, text) {
        await latency(100);
        ticketsState = ticketsState.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                updatedAt: new Date().toISOString(),
                messages: [
                  ...t.messages,
                  {
                    id: createUniqueId('msg'),
                    sender: 'driver',
                    text,
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : t,
        );
        return ticketsState.find((t) => t.id === ticketId)!;
      },
    },
    chat: {
      async getMessages(rideId) {
        await latency(60);
        if (!chatMap.has(rideId)) {
          chatMap.set(
            rideId,
            demoInitialChat.map((m) => ({ ...m, rideId })),
          );
        }
        return [...(chatMap.get(rideId) ?? [])];
      },
      async sendMessage(rideId, text) {
        await latency(60);
        const msg: ChatMessage = {
          id: createUniqueId('chat'),
          rideId,
          sender: 'driver',
          text,
          createdAt: new Date().toISOString(),
          read: true,
        };
        const current = chatMap.get(rideId) ?? [];
        chatMap.set(rideId, [...current, msg]);
        return msg;
      },
    },
    notifications: {
      async getNotifications() {
        await latency(80);
        return [...notificationsState];
      },
      async markAsRead(id) {
        await latency(50);
        notificationsState = notificationsState.map((n) =>
          n.id === id ? { ...n, read: true } : n,
        );
      },
    },
  };
}

export function recordMockRideRewards(
  ledger: MockLedgerState,
  ride: Ride,
): { coinsEarned: number } {
  ledger.streakState = applyCompletedRide(ledger.streakState, ride);
  const { coinState, coinsEarned } = accrueCoins(ledger.coinState, ride.distanceKm, {
    tripId: ride.id,
    date: toIndiaDay(ride.completedAt ?? ride.requestedAt),
  });
  ledger.coinState = coinState;
  return { coinsEarned };
}

export function createInitialLedger(): MockLedgerState {
  return {
    walletBalance: 1850,
    transactions: [...demoWalletTransactions],
    payouts: [...demoPayouts],
    streakState: {
      ...demoStreakState,
      history: demoStreakState.history.map((h) => ({ ...h })),
    },
    coinState: {
      ...demoCoinState,
      ledger: demoCoinState.ledger.map((l) => ({ ...l })),
    },
  };
}
