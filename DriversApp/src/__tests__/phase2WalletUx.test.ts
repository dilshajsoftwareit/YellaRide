import { Share } from 'react-native';

import { DEFAULT_WALLET_CONFIG } from '../mock/wallet/config';
import { LedgerEntry, PayoutMethod, WalletRideRecord, WalletStatement } from '../mock/wallet/types';
import { disputeApi } from '../services/wallet';
import { formatINR, formatPaise } from '../utils/format';
import {
  buildStatementCsv,
  buildStatementPdfDocument,
  exportOrShareContent,
  filterLedgerByPeriod,
} from '../utils/statementExporter';
import { rupeesInputToPaise, sanitizeRupeeInput } from '../utils/walletCalculator';
import {
  buildPeriodChartData,
  buildUnifiedHistoryItems,
  computeDefaultWithdrawalRupees,
  deriveWithdrawalBlockReason,
  filterWalletHistoryItems,
} from '../utils/walletUxHelpers';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(async () => true),
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestBackgroundPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  hasServicesEnabledAsync: async () => true,
  getForegroundPermissionsAsync: async () => ({ granted: true }),
  getCurrentPositionAsync: async () => ({
    coords: { latitude: 17.44, longitude: 78.38, heading: 0 },
  }),
  watchPositionAsync: async () => ({ remove: jest.fn() }),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  scheduleNotificationAsync: jest.fn(async () => 'notif-1'),
}));

interface NodeFs {
  existsSync: (p: string) => boolean;
  readFileSync: (p: string, enc: string) => string;
  readdirSync: (p: string) => string[];
}
interface NodePath {
  join: (...parts: string[]) => string;
}
declare const require: (id: string) => unknown;
declare const __dirname: string;
const fs = require('fs') as NodeFs;
const path = require('path') as NodePath;

describe('Phase 2 — Wallet UX, Export, Disputes, i18n & Accessibility', () => {
  beforeEach(() => {
    disputeApi.resetForTests?.();
  });

  test('F-33 & F-34: single rupee formatter, sanitizeRupeeInput, and strict rupeesInputToPaise', () => {
    expect(formatPaise(7140)).toBe('₹71.40');
    expect(formatPaise(-124050, { signed: true })).toBe('-₹1,240.50');
    expect(formatPaise(12405000, { signed: true })).toBe('+₹1,24,050.00');
    expect(formatINR(124050)).toBe('₹1,24,050');

    expect(sanitizeRupeeInput('₹123.456abc')).toBe('123.45');
    expect(sanitizeRupeeInput('500..25')).toBe('500.25');

    // "1e5" must NOT parse as 100000 rupees OR collapse to 15 rupees
    expect(rupeesInputToPaise('1e5')).toBe(0);
    expect(rupeesInputToPaise('1E5')).toBe(0);
    expect(rupeesInputToPaise('12.345')).toBe(0);
    expect(rupeesInputToPaise('-100')).toBe(0);
    expect(rupeesInputToPaise('₹1,240.50')).toBe(124050);
    expect(rupeesInputToPaise('500')).toBe(50000);
  });

  test('F-21: chart follows selected period (TODAY/WEEK/MONTH) and W1 uses policy GST pct', () => {
    const anchorMs = Date.UTC(2026, 11, 1, 10, 0, 0); // 1 Dec 2026 15:30 IST
    const rides: WalletRideRecord[] = [
      {
        id: 'RD-1',
        routeShort: 'HITEC -> Madhapur',
        dateIso: new Date(Date.UTC(2026, 11, 1, 5, 0, 0)).toISOString(), // 10:30 IST today -> slot 06-12
        paymentMode: 'ONLINE',
        farePaise: 50000,
        commissionPct: 20,
        commissionPaise: 10000,
        gstPct: 18,
        gstPaise: 1800,
        tdsPct: 0.1,
        tdsPaise: 50,
        netEffectPaise: 38150,
        holdStatus: 'NOT_APPLICABLE',
        relatedLedgerIds: [],
      },
      {
        id: 'RD-2',
        routeShort: 'Gachibowli -> Airport',
        dateIso: new Date(Date.UTC(2026, 10, 20, 6, 0, 0)).toISOString(), // 11 days ago (month view)
        paymentMode: 'ONLINE',
        farePaise: 100000,
        commissionPct: 20,
        commissionPaise: 20000,
        gstPct: 18,
        gstPaise: 3600,
        tdsPct: 0.1,
        tdsPaise: 100,
        netEffectPaise: 76300,
        holdStatus: 'NOT_APPLICABLE',
        relatedLedgerIds: [],
      },
    ];

    const todayBars = buildPeriodChartData(rides, 'TODAY', anchorMs);
    expect(todayBars).toHaveLength(4);
    expect(todayBars.map((b) => b.label)).toEqual(['00–06', '06–12', '12–18', '18–24']);
    expect(todayBars[1].earnedPaise).toBe(50000);
    expect(todayBars[1].deductionPaise).toBe(11850);

    const weekBars = buildPeriodChartData(rides, 'WEEK', anchorMs);
    expect(weekBars).toHaveLength(7);
    expect(weekBars[6].earnedPaise).toBe(50000);

    const monthBars = buildPeriodChartData(rides, 'MONTH', anchorMs);
    expect(monthBars).toHaveLength(4);
    expect(monthBars.map((b) => b.label)).toEqual(['W1', 'W2', 'W3', 'W4']);
    const monthTotal = monthBars.reduce((s, b) => s + b.earnedPaise, 0);
    expect(monthTotal).toBe(150000);

    const w1Src = fs.readFileSync(
      path.join(__dirname, '../screens/wallet/W1WalletHomeScreen.tsx'),
      'utf8',
    );
    expect(w1Src).not.toContain('GST (18%)');
    expect(w1Src).toContain('config.gstPct');
    // F-33: only one Pay Dues CTA
    expect((w1Src.match(/payDuesCta/g) ?? []).length).toBeLessThanOrEqual(2); // label + accessibilityLabel on single button
  });

  test('Unified WalletHistory filters across All/Earnings/Payments/Withdrawals and removes W2-W5', () => {
    expect(fs.existsSync(path.join(__dirname, '../screens/wallet/W2TripEarningsScreen.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(__dirname, '../screens/wallet/W3TransactionHistoryScreen.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(__dirname, '../screens/wallet/W4WalletLedgerScreen.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(__dirname, '../screens/wallet/W5EntryDetailScreen.tsx'))).toBe(false);

    const anchorMs = Date.UTC(2026, 11, 1, 12, 0, 0);
    const ledger: LedgerEntry[] = [
      {
        id: 'led_1',
        createdAt: new Date(anchorMs - 3600_000).toISOString(),
        type: 'FARE',
        title: 'Online Ride • Airport',
        subtitle: 'UPI',
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: 30000,
        bucketBalanceAfterPaise: 30000,
        overallDeltaPaise: 30000,
        overallBalanceAfterPaise: 30000,
        status: 'SUCCESS',
        referenceId: 'RD-501',
        rideId: 'RD-501',
        timeline: [],
      },
      {
        id: 'led_2',
        createdAt: new Date(anchorMs - 7200_000).toISOString(),
        type: 'TOPUP',
        title: 'Add Money (UPI)',
        subtitle: 'ORD-701',
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: 20000,
        bucketBalanceAfterPaise: 50000,
        overallDeltaPaise: 20000,
        overallBalanceAfterPaise: 50000,
        status: 'PENDING',
        referenceId: 'ORD-701',
        timeline: [],
      },
      {
        id: 'led_3',
        createdAt: new Date(anchorMs - 86400_000 * 10).toISOString(),
        type: 'WITHDRAWAL',
        title: 'Bank Withdrawal',
        subtitle: 'WD-901',
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: -25000,
        bucketBalanceAfterPaise: 25000,
        overallDeltaPaise: -25000,
        overallBalanceAfterPaise: 25000,
        status: 'FAILED',
        referenceId: 'WD-901',
        withdrawalId: 'WD-901',
        timeline: [],
      },
    ];

    const items = buildUnifiedHistoryItems(ledger, [], [], {
      onlineMode: 'Online payment',
      cashMode: 'Cash ride',
    });
    expect(items).toHaveLength(3);

    expect(
      filterWalletHistoryItems(items, {
        tab: 'EARNINGS',
        statusFilter: 'ALL',
        dateDays: 0,
        minRupees: '',
        search: '',
        anchorNowMs: anchorMs,
      }),
    ).toHaveLength(1);

    expect(
      filterWalletHistoryItems(items, {
        tab: 'WITHDRAWALS',
        statusFilter: 'FAILED',
        dateDays: 0,
        minRupees: '',
        search: 'WD-901',
        anchorNowMs: anchorMs,
      }),
    ).toHaveLength(1);

    expect(
      filterWalletHistoryItems(items, {
        tab: 'ALL',
        statusFilter: 'ALL',
        dateDays: 7,
        minRupees: '250',
        search: '',
        anchorNowMs: anchorMs,
      }).map((i) => i.reference),
    ).toEqual(['RD-501']);
  });

  test('Withdraw default amount and exact blocking reasons', () => {
    expect(computeDefaultWithdrawalRupees(120000)).toBe('500');
    expect(computeDefaultWithdrawalRupees(35050)).toBe('350');
    expect(computeDefaultWithdrawalRupees(0)).toBe('0');

    const baseMethod: PayoutMethod = {
      id: 'pm_1',
      kind: 'UPI',
      label: 'Primary UPI',
      maskedDetail: 'driver@okaxis',
      accountHolderName: 'Ramesh',
      status: 'ACTIVE',
      isDefault: true,
      createdAt: new Date().toISOString(),
    };
    const fakeT = (k: string) => k;

    expect(
      deriveWithdrawalBlockReason({
        kycApproved: false,
        walletFrozen: false,
        walletMode: 'NORMAL',
        selectedMethod: baseMethod,
        remainingDailyPaise: 100_000,
        config: DEFAULT_WALLET_CONFIG,
        t: fakeT,
      })?.code,
    ).toBe('KYC');

    expect(
      deriveWithdrawalBlockReason({
        kycApproved: true,
        walletFrozen: false,
        walletMode: 'OFFLINE_BLOCKED',
        selectedMethod: baseMethod,
        remainingDailyPaise: 100_000,
        config: DEFAULT_WALLET_CONFIG,
        t: fakeT,
      })?.code,
    ).toBe('DUES_HARD');

    expect(
      deriveWithdrawalBlockReason({
        kycApproved: true,
        walletFrozen: false,
        walletMode: 'NORMAL',
        selectedMethod: {
          ...baseMethod,
          status: 'COOLING',
          coolingEndsAt: new Date(Date.now() + 3600_000).toISOString(),
        },
        remainingDailyPaise: 100_000,
        config: DEFAULT_WALLET_CONFIG,
        t: fakeT,
      })?.code,
    ).toBe('COOLING');

    expect(
      deriveWithdrawalBlockReason({
        kycApproved: true,
        walletFrozen: false,
        walletMode: 'NORMAL',
        selectedMethod: baseMethod,
        remainingDailyPaise: 5000, // below min Rs 100
        config: DEFAULT_WALLET_CONFIG,
        t: fakeT,
      })?.code,
    ).toBe('DAILY_LIMIT');

    expect(
      deriveWithdrawalBlockReason({
        kycApproved: true,
        walletFrozen: false,
        walletMode: 'NORMAL',
        selectedMethod: baseMethod,
        remainingDailyPaise: 100_000,
        config: DEFAULT_WALLET_CONFIG,
        t: fakeT,
      }),
    ).toBeNull();
  });

  test('F-22: generates real PDF 1.4 and CSV for selected period and reports success only when shared/written', async () => {
    const now = new Date(Date.UTC(2026, 11, 1, 12, 0, 0));
    const entries: LedgerEntry[] = [
      {
        id: 'led_nov',
        createdAt: new Date(Date.UTC(2026, 10, 15, 6, 0, 0)).toISOString(),
        type: 'FARE',
        title: 'Nov Ride',
        subtitle: 'UPI',
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: 20000,
        bucketBalanceAfterPaise: 20000,
        overallDeltaPaise: 20000,
        overallBalanceAfterPaise: 20000,
        status: 'SUCCESS',
        referenceId: 'RD-NOV',
        timeline: [],
      },
      {
        id: 'led_dec',
        createdAt: now.toISOString(),
        type: 'FARE',
        title: 'Dec Ride',
        subtitle: 'UPI',
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: 30000,
        bucketBalanceAfterPaise: 50000,
        overallDeltaPaise: 30000,
        overallBalanceAfterPaise: 50000,
        status: 'SUCCESS',
        referenceId: 'RD-DEC',
        timeline: [],
      },
    ];

    const thisMonthEntries = filterLedgerByPeriod(entries, 'THIS_MONTH', undefined, undefined, now);
    expect(thisMonthEntries.map((e) => e.id)).toEqual(['led_dec']);

    const lastMonthEntries = filterLedgerByPeriod(entries, 'LAST_MONTH', undefined, undefined, now);
    expect(lastMonthEntries.map((e) => e.id)).toEqual(['led_nov']);

    const statement: WalletStatement = {
      id: 'stm_dec',
      periodKey: 'THIS_MONTH',
      label: 'This Month',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      openingBalancePaise: 20000,
      totalCreditsPaise: 30000,
      totalDebitsPaise: 0,
      closingBalancePaise: 50000,
      reconciled: true,
      totalGstPaise: 0,
      totalTdsPaise: 0,
      rideCount: 1,
    };

    const csv = buildStatementCsv({ statement, entries: thisMonthEntries, driverName: 'Ramesh' });
    expect(csv).toContain('IST Date,Title,Category,Amount (INR),Balance After (INR),Reference');
    expect(csv).toContain('RD-DEC');
    expect(csv).not.toContain('RD-NOV');

    const pdf = buildStatementPdfDocument({ statement, entries: thisMonthEntries, driverName: 'Ramesh' });
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('/Type /Catalog');
    expect(pdf).toContain('/BaseFont /Helvetica');
    expect(pdf).toContain('xref');
    expect(pdf).toContain('startxref');
    expect(pdf).toContain('%%EOF');
    expect(pdf).toContain('RD-DEC');

    const shareSpy = jest.spyOn(Share, 'share');
    shareSpy.mockResolvedValueOnce({ action: 'dismissedAction' } as never);
    const cancelledRes = await exportOrShareContent({
      filename: 'Statement.pdf',
      content: pdf,
      title: 'Statement',
    });
    expect(cancelledRes.ok).toBe(false);
    expect(cancelledRes.cancelled).toBe(true);

    shareSpy.mockResolvedValueOnce({ action: Share.sharedAction } as never);
    const sharedRes = await exportOrShareContent({
      filename: 'Statement.pdf',
      content: pdf,
      title: 'Statement',
    });
    expect(sharedRes.ok).toBe(true);
    expect(sharedRes.method).toBe('SHARE_SHEET');
    shareSpy.mockRestore();
  });

  test('F-30 (wallet): DisputeApi creates ticket with reply SLA and adds wallet notification', async () => {
    const created = await disputeApi.createDispute(
      {
        reason: 'Wrong deduction',
        category: 'Wrong deduction',
        note: 'GST charged twice on RD-900',
        relatedEntryId: 'led_900',
        relatedReference: 'RD-900',
      },
      1_700_000_000_000,
    );

    expect(created.ticket.id).toMatch(/^DSP-\d+$/);
    expect(created.expectedReplyHours).toBe(24);
    expect(disputeApi.listDisputes()[0].relatedReference).toBe('RD-900');
    const notifs = disputeApi.listNotifications();
    expect(notifs[0].category).toBe('DISPUTE_UPDATE');
    expect(notifs[0].read).toBe(false);

    disputeApi.markNotificationRead(notifs[0].id);
    expect(disputeApi.listNotifications()[0].read).toBe(true);
  });

  test('F-31: en, hi, and te locale files have identical keys & placeholder tokens', () => {
    const readJson = (name: string) =>
      JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n', name), 'utf8')) as Record<
        string,
        unknown
      >;
    const en = readJson('en.json');
    const hi = readJson('hi.json');
    const te = readJson('te.json');

    const flatten = (obj: Record<string, unknown>, prefix = ''): Record<string, string> => {
      const out: Record<string, string> = {};
      for (const key of Object.keys(obj).sort()) {
        const val = obj[key];
        const nextKey = prefix ? `${prefix}.${key}` : key;
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          Object.assign(out, flatten(val as Record<string, unknown>, nextKey));
        } else {
          out[nextKey] = String(val ?? '');
        }
      }
      return out;
    };

    const enMap = flatten(en);
    const hiMap = flatten(hi);
    const teMap = flatten(te);
    const enKeys = Object.keys(enMap);

    expect(Object.keys(hiMap)).toEqual(enKeys);
    expect(Object.keys(teMap)).toEqual(enKeys);

    const placeholders = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const key of enKeys) {
      expect(placeholders(hiMap[key])).toEqual(placeholders(enMap[key]));
      expect(placeholders(teMap[key])).toEqual(placeholders(enMap[key]));
    }
  });

  test('F-36 & Task 1: Zero unlabeled tappables in Wallet/KYC and no visible Demo pill/W1-W15 labels', () => {
    const dirs = [
      path.join(__dirname, '../screens/wallet'),
      path.join(__dirname, '../components/wallet'),
      path.join(__dirname, '../screens/kyc'),
      path.join(__dirname, '../components/kyc'),
    ];
    const missingA11y: string[] = [];
    for (const dir of dirs) {
      for (const file of fs.readdirSync(dir)) {
        const full = path.join(dir, file);
        const src = fs.readFileSync(full, 'utf8');
        const regex = /<Pressable\b([\s\S]*?)>/g;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(src)) !== null) {
          const attrs = match[1];
          if (!attrs.includes('accessibilityLabel') || !attrs.includes('accessibilityRole')) {
            missingA11y.push(`${file}: ${attrs.slice(0, 60)}`);
          }
        }
        expect(src).not.toMatch(/W\d+[–-]W\d+/);
      }
    }
    expect(missingA11y).toEqual([]);

    const headerSrc = fs.readFileSync(
      path.join(__dirname, '../components/wallet/WalletHeader.tsx'),
      'utf8',
    );
    expect(headerSrc).not.toContain('Open Full Wallet Hub');
    expect(headerSrc).not.toContain('Long-press header or tap Demo');
  });
});
