import { useAppStore } from '../store/useAppStore';
import { DriverExpense } from '../types';
import {
  computeCategoryBreakdown,
  computeExpensePeriodSummary,
  computeMonthExpenseSummary,
  computeProfitAndCostPerKm,
  computeSixMonthComparison,
  getExpensePeriodRange,
  getTopExpenseCategories,
  groupExpensesByDate,
  groupExpensesByMonth,
  listAvailableExpenseMonths,
  validateExpenseInput,
} from '../utils/expenseAnalytics';
import { buildExpensesCsv, buildExpensesSummaryText } from '../utils/statementExporter';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k: string) => store.get(k) ?? null),
      setItem: jest.fn(async (k: string, v: string) => {
        store.set(k, v);
      }),
      removeItem: jest.fn(async (k: string) => {
        store.delete(k);
      }),
    },
  };
});

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

jest.mock('expo-secure-store', () => {
  const sec = new Map<string, string>();
  return {
    isAvailableAsync: async () => true,
    getItemAsync: async (k: string) => sec.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => {
      sec.set(k, v);
    },
    deleteItemAsync: async (k: string) => {
      sec.delete(k);
    },
  };
});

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
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

function makeExp(
  id: string,
  dateKey: string,
  category: DriverExpense['category'],
  amountPaise: number,
): DriverExpense {
  return {
    id,
    dateKey,
    category,
    amountPaise,
    paymentMode: 'upi',
    vehicleType: 'cab',
    recurring: 'none',
    createdAt: `${dateKey}T10:00:00.000Z`,
    updatedAt: `${dateKey}T10:00:00.000Z`,
  };
}

describe('Driver Expense Tracker Analytics & Store', () => {
  test('IST period boundaries and previous-period delta calculation', () => {
    // 2026-12-07 00:15 IST = 2026-12-06T18:45:00.000Z
    const nowMs = Date.UTC(2026, 11, 6, 18, 45, 0);
    const todayRange = getExpensePeriodRange('today', nowMs);
    expect(todayRange.startKey).toBe('2026-12-07');
    expect(todayRange.prevStartKey).toBe('2026-12-06');

    const expenses: DriverExpense[] = [
      makeExp('e1', '2026-12-07', 'fuel', 60_000),
      makeExp('e2', '2026-12-07', 'food_tea', 15_000),
      makeExp('e3', '2026-12-06', 'fuel', 50_000),
    ];

    const todaySummary = computeExpensePeriodSummary(expenses, 'today', nowMs);
    expect(todaySummary.totalPaise).toBe(75_000);
    expect(todaySummary.prevTotalPaise).toBe(50_000);
    expect(todaySummary.deltaPct).toBe(50); // +50% vs yesterday
    expect(todaySummary.highestDay).toEqual({ dateKey: '2026-12-07', totalPaise: 75_000 });
  });

  test('category percentages always sum to 100 even with repeating fractions', () => {
    const expenses: DriverExpense[] = [
      makeExp('e1', '2026-12-07', 'fuel', 10_000),
      makeExp('e2', '2026-12-07', 'toll', 10_000),
      makeExp('e3', '2026-12-07', 'parking', 10_000),
    ];
    const breakdown = computeCategoryBreakdown(expenses);
    expect(breakdown).toHaveLength(3);
    expect(breakdown.reduce((s, b) => s + b.percentage, 0)).toBe(100);

    const oddExpenses: DriverExpense[] = [
      makeExp('e4', '2026-12-07', 'fuel', 53_123),
      makeExp('e5', '2026-12-07', 'maintenance', 27_451),
      makeExp('e6', '2026-12-07', 'cleaning', 11_111),
      makeExp('e7', '2026-12-07', 'food_tea', 7_777),
    ];
    const oddBreakdown = computeCategoryBreakdown(oddExpenses);
    expect(oddBreakdown.reduce((s, b) => s + b.percentage, 0)).toBe(100);
  });

  test('profit, profit margin, and cost per km calculations are exact in paise', () => {
    const metrics = computeProfitAndCostPerKm({
      netEarningsPaise: 250_000,
      totalExpensesPaise: 75_000,
      totalDistanceKm: 150,
    });
    expect(metrics.netProfitPaise).toBe(175_000);
    expect(metrics.profitMarginPct).toBe(70);
    expect(metrics.costPerKmPaise).toBe(500);
  });

  test('month grouping, 6-month comparison, top categories, and validation work accurately', () => {
    const nowMs = Date.UTC(2026, 11, 7, 10, 0, 0);
    const expenses: DriverExpense[] = [
      makeExp('a', '2026-12-05', 'fuel', 40_000),
      makeExp('b', '2026-12-02', 'fuel', 30_000),
      makeExp('c', '2026-11-18', 'toll', 15_000),
      makeExp('d', '2026-10-10', 'food_tea', 10_000),
    ];

    const groups = groupExpensesByMonth(expenses);
    expect(groups.map((g) => g.monthKey)).toEqual(['2026-12', '2026-11', '2026-10']);
    expect(groups[0].totalPaise).toBe(70_000);

    const byDate = groupExpensesByDate(expenses);
    expect(byDate.map((g) => g.dateKey)).toEqual(['2026-12-05', '2026-12-02', '2026-11-18', '2026-10-10']);
    expect(byDate[0].totalPaise).toBe(40_000);

    const decPreview = computeMonthExpenseSummary(expenses, '2026-12');
    expect(decPreview.totalPaise).toBe(70_000);
    expect(decPreview.count).toBe(2);
    expect(decPreview.label).toBe('Dec 2026');

    const monthsList = listAvailableExpenseMonths(expenses, nowMs, 6);
    expect(monthsList).toHaveLength(6);
    expect(monthsList[0]).toMatchObject({ monthKey: '2026-12', totalPaise: 70_000, count: 2 });
    expect(monthsList[1]).toMatchObject({ monthKey: '2026-11', totalPaise: 15_000, count: 1 });

    const sixMonths = computeSixMonthComparison(expenses, nowMs);
    expect(sixMonths).toHaveLength(6);
    expect(sixMonths[5].key).toBe('2026-12');
    expect(sixMonths[5].totalPaise).toBe(70_000);

    expect(getTopExpenseCategories(expenses, 3)[0]).toBe('fuel');

    expect(validateExpenseInput({ amountPaise: 0, dateKey: '2026-12-07', todayKey: '2026-12-07' }).valid).toBe(false);
    expect(validateExpenseInput({ amountPaise: 50_000, dateKey: '2026-12-08', todayKey: '2026-12-07' }).errorKey).toBe('expenses.validation.futureDate');
    expect(validateExpenseInput({ amountPaise: 50_000, dateKey: '2026-12-07', todayKey: '2026-12-07' }).valid).toBe(true);

    const csv = buildExpensesCsv({ expenses, periodLabel: 'Dec 2026', driverName: 'Ramesh' });
    expect(csv).toContain('Expense Report,Dec 2026');
    expect(csv).toContain('2026-12-05,fuel,UPI,400.00');
    const summaryText = buildExpensesSummaryText({ expenses, periodLabel: 'Dec 2026', driverName: 'Ramesh' });
    expect(summaryText).toContain('Total Spent: ₹950.00');
  });

  test('expenseSlice supports add, update, and delete', () => {
    const created = useAppStore.getState().addExpense({
      amountPaise: 45_000,
      category: 'fuel',
      dateKey: '2026-12-07',
      paymentMode: 'upi',
      vehicleType: 'cab',
      recurring: 'none',
      note: 'CNG test',
    });
    expect(useAppStore.getState().expenses.some((e) => e.id === created.id)).toBe(true);

    useAppStore.getState().updateExpense(created.id, { amountPaise: 55_000 });
    expect(useAppStore.getState().expenses.find((e) => e.id === created.id)?.amountPaise).toBe(55_000);

    useAppStore.getState().deleteExpense(created.id);
    expect(useAppStore.getState().expenses.some((e) => e.id === created.id)).toBe(false);
  });
});
