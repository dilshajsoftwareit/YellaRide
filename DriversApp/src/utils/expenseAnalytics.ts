import { EXPENSE_CATEGORIES, MAX_EXPENSE_PAISE } from '../config/expenseCategories';
import { DriverExpense, ExpenseCategory, ExpensePeriodKey } from '../types';
import { getIndiaDateParts, getIndiaDayKey } from './istDate';
import { addIndiaDays } from './streak';

export interface ExpensePeriodRange {
  startKey: string;
  endKey: string;
  prevStartKey: string;
  prevEndKey: string;
  daysCount: number;
}

export interface ExpensePeriodSummary {
  totalPaise: number;
  prevTotalPaise: number;
  deltaPct: number | null;
  count: number;
  avgDailyPaise: number;
  highestDay: { dateKey: string; totalPaise: number } | null;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  totalPaise: number;
  count: number;
  percentage: number;
}

export interface ExpenseTrendPoint {
  label: string;
  key: string;
  totalPaise: number;
  highlight?: boolean;
}

export interface ExpenseMonthGroup {
  monthKey: string; // YYYY-MM
  label: string;
  totalPaise: number;
  items: DriverExpense[];
}

export interface ExpenseDateGroup {
  dateKey: string; // YYYY-MM-DD
  totalPaise: number;
  items: DriverExpense[];
}

export interface ProfitAndCostMetrics {
  netEarningsPaise: number;
  totalExpensesPaise: number;
  netProfitPaise: number;
  profitMarginPct: number;
  costPerKmPaise: number;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatMonthKeyLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const m = Number(mStr);
  const label = MONTH_SHORT[m - 1] ?? mStr;
  return `${label} ${yStr}`;
}

function diffDaysInclusive(startKey: string, endKey: string): number {
  const [sy, sm, sd] = startKey.split('-').map(Number);
  const [ey, em, ed] = endKey.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((endUtc - startUtc) / 86_400_000) + 1);
}

function getIsoWeekDayMondayFirst(dayKey: string): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return day === 0 ? 6 : day - 1; // 0=Mon..6=Sun
}

/**
 * Resolves IST (Asia/Kolkata) calendar day ranges [startKey..endKey] and the equal-length
 * previous comparison range [prevStartKey..prevEndKey].
 */
export function getExpensePeriodRange(
  period: ExpensePeriodKey,
  nowMs: number = Date.now(),
  customStart?: string,
  customEnd?: string,
): ExpensePeriodRange {
  const todayKey = getIndiaDayKey(nowMs);
  const { year, month } = getIndiaDateParts(new Date(nowMs));

  if (period === 'today') {
    const prevKey = addIndiaDays(todayKey, -1);
    return {
      startKey: todayKey,
      endKey: todayKey,
      prevStartKey: prevKey,
      prevEndKey: prevKey,
      daysCount: 1,
    };
  }

  if (period === 'week') {
    const offsetFromMon = getIsoWeekDayMondayFirst(todayKey);
    const startKey = addIndiaDays(todayKey, -offsetFromMon);
    const endKey = todayKey;
    const daysCount = diffDaysInclusive(startKey, endKey);
    const prevEndKey = addIndiaDays(startKey, -1);
    const prevStartKey = addIndiaDays(prevEndKey, -(daysCount - 1));
    return { startKey, endKey, prevStartKey, prevEndKey, daysCount };
  }

  if (period === 'month') {
    const startKey = `${year}-${String(month).padStart(2, '0')}-01`;
    const endKey = todayKey;
    const daysCount = diffDaysInclusive(startKey, endKey);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonthStart = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`;
    const daysInPrevMonth = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
    const clampedDay = Math.min(daysCount, daysInPrevMonth);
    const prevEndKey = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
    return {
      startKey,
      endKey,
      prevStartKey: prevMonthStart,
      prevEndKey,
      daysCount,
    };
  }

  if (period === 'year') {
    const startKey = `${year}-01-01`;
    const endKey = todayKey;
    const daysCount = diffDaysInclusive(startKey, endKey);
    const prevStartKey = `${year - 1}-01-01`;
    const prevEndKey = `${year - 1}-${todayKey.slice(5)}`;
    return { startKey, endKey, prevStartKey, prevEndKey, daysCount };
  }

  // Custom range (fallback to current month if custom bounds missing)
  const rawStart = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart) ? customStart : `${year}-${String(month).padStart(2, '0')}-01`;
  const rawEnd = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : todayKey;
  const startKey = rawStart <= rawEnd ? rawStart : rawEnd;
  const endKey = rawStart <= rawEnd ? rawEnd : rawStart;
  const daysCount = diffDaysInclusive(startKey, endKey);
  const prevEndKey = addIndiaDays(startKey, -1);
  const prevStartKey = addIndiaDays(prevEndKey, -(daysCount - 1));
  return { startKey, endKey, prevStartKey, prevEndKey, daysCount };
}

function filterExpensesByRange(
  expenses: DriverExpense[],
  startKey: string,
  endKey: string,
): DriverExpense[] {
  return expenses.filter((e) => e.dateKey >= startKey && e.dateKey <= endKey);
}

export function computeExpensePeriodSummary(
  expenses: DriverExpense[],
  period: ExpensePeriodKey,
  nowMs: number = Date.now(),
  customStart?: string,
  customEnd?: string,
): ExpensePeriodSummary {
  const range = getExpensePeriodRange(period, nowMs, customStart, customEnd);
  const current = filterExpensesByRange(expenses, range.startKey, range.endKey);
  const previous = filterExpensesByRange(expenses, range.prevStartKey, range.prevEndKey);

  const totalPaise = current.reduce((s, e) => s + e.amountPaise, 0);
  const prevTotalPaise = previous.reduce((s, e) => s + e.amountPaise, 0);
  const deltaPct =
    prevTotalPaise > 0
      ? Math.round(((totalPaise - prevTotalPaise) / prevTotalPaise) * 100)
      : totalPaise > 0
        ? 100
        : null;

  const byDay = new Map<string, number>();
  for (const item of current) {
    byDay.set(item.dateKey, (byDay.get(item.dateKey) ?? 0) + item.amountPaise);
  }
  let highestDay: { dateKey: string; totalPaise: number } | null = null;
  for (const [dateKey, dayTotal] of byDay.entries()) {
    if (!highestDay || dayTotal > highestDay.totalPaise) {
      highestDay = { dateKey, totalPaise: dayTotal };
    }
  }

  return {
    totalPaise,
    prevTotalPaise,
    deltaPct,
    count: current.length,
    avgDailyPaise: Math.round(totalPaise / Math.max(1, range.daysCount)),
    highestDay,
  };
}

/**
 * Computes category breakdown sorted descending by spend.
 * When totalPaise > 0, integer percentages are adjusted by largest-remainder so they sum to exactly 100.
 */
export function computeCategoryBreakdown(expenses: DriverExpense[]): CategoryBreakdownItem[] {
  const totals = new Map<ExpenseCategory, { totalPaise: number; count: number }>();
  for (const exp of expenses) {
    const prev = totals.get(exp.category) ?? { totalPaise: 0, count: 0 };
    totals.set(exp.category, {
      totalPaise: prev.totalPaise + exp.amountPaise,
      count: prev.count + 1,
    });
  }

  const grandTotal = Array.from(totals.values()).reduce((s, x) => s + x.totalPaise, 0);
  if (grandTotal <= 0) {
    return [];
  }

  const rows = Array.from(totals.entries())
    .map(([category, info]) => {
      const exact = (info.totalPaise * 100) / grandTotal;
      return {
        category,
        totalPaise: info.totalPaise,
        count: info.count,
        floorPct: Math.floor(exact),
        frac: exact - Math.floor(exact),
      };
    })
    .sort((a, b) => b.totalPaise - a.totalPaise);

  const floorSum = rows.reduce((s, r) => s + r.floorPct, 0);
  const remainder = Math.max(0, 100 - floorSum);
  const byFracOrder = [...rows]
    .map((r, idx) => ({ idx, frac: r.frac }))
    .sort((a, b) => b.frac - a.frac);

  const pcts = rows.map((r) => r.floorPct);
  for (let i = 0; i < remainder && i < byFracOrder.length; i += 1) {
    pcts[byFracOrder[i].idx] += 1;
  }

  return rows.map((r, idx) => ({
    category: r.category,
    totalPaise: r.totalPaise,
    count: r.count,
    percentage: pcts[idx],
  }));
}

export function computeSixMonthComparison(
  expenses: DriverExpense[],
  nowMs: number = Date.now(),
): ExpenseTrendPoint[] {
  const { year, month } = getIndiaDateParts(new Date(nowMs));
  const points: ExpenseTrendPoint[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(year, month - 1 - offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const monthKey = `${y}-${String(m).padStart(2, '0')}`;
    const totalPaise = expenses
      .filter((e) => e.dateKey.startsWith(monthKey))
      .reduce((s, e) => s + e.amountPaise, 0);
    points.push({
      label: MONTH_SHORT[m - 1],
      key: monthKey,
      totalPaise,
      highlight: offset === 0,
    });
  }
  return points;
}

export function computeProfitAndCostPerKm(input: {
  netEarningsPaise: number;
  totalExpensesPaise: number;
  totalDistanceKm: number;
}): ProfitAndCostMetrics {
  const netEarningsPaise = Math.round(input.netEarningsPaise);
  const totalExpensesPaise = Math.max(0, Math.round(input.totalExpensesPaise));
  const netProfitPaise = netEarningsPaise - totalExpensesPaise;
  const profitMarginPct =
    netEarningsPaise > 0 ? Math.round((netProfitPaise / netEarningsPaise) * 100) : 0;
  const costPerKmPaise =
    input.totalDistanceKm > 0 ? Math.round(totalExpensesPaise / input.totalDistanceKm) : 0;

  return {
    netEarningsPaise,
    totalExpensesPaise,
    netProfitPaise,
    profitMarginPct,
    costPerKmPaise,
  };
}

export function groupExpensesByMonth(expenses: DriverExpense[]): ExpenseMonthGroup[] {
  const map = new Map<string, DriverExpense[]>();
  const sorted = [...expenses].sort((a, b) =>
    b.dateKey !== a.dateKey
      ? b.dateKey.localeCompare(a.dateKey)
      : b.createdAt.localeCompare(a.createdAt),
  );
  for (const exp of sorted) {
    const monthKey = exp.dateKey.slice(0, 7);
    const list = map.get(monthKey) ?? [];
    list.push(exp);
    map.set(monthKey, list);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([monthKey, items]) => ({
      monthKey,
      label: formatMonthKeyLabel(monthKey),
      totalPaise: items.reduce((s, x) => s + x.amountPaise, 0),
      items,
    }));
}

export function groupExpensesByDate(expenses: DriverExpense[]): ExpenseDateGroup[] {
  const map = new Map<string, DriverExpense[]>();
  const sorted = [...expenses].sort((a, b) =>
    b.dateKey !== a.dateKey
      ? b.dateKey.localeCompare(a.dateKey)
      : b.createdAt.localeCompare(a.createdAt),
  );
  for (const exp of sorted) {
    const list = map.get(exp.dateKey) ?? [];
    list.push(exp);
    map.set(exp.dateKey, list);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, items]) => ({
      dateKey,
      totalPaise: items.reduce((s, x) => s + x.amountPaise, 0),
      items,
    }));
}

export function computeMonthExpenseSummary(
  expenses: DriverExpense[],
  monthKey: string,
): {
  monthKey: string;
  label: string;
  totalPaise: number;
  count: number;
  items: DriverExpense[];
} {
  const items = expenses
    .filter((e) => e.dateKey.startsWith(monthKey))
    .sort((a, b) =>
      b.dateKey !== a.dateKey
        ? b.dateKey.localeCompare(a.dateKey)
        : b.createdAt.localeCompare(a.createdAt),
    );
  return {
    monthKey,
    label: formatMonthKeyLabel(monthKey),
    totalPaise: items.reduce((s, x) => s + x.amountPaise, 0),
    count: items.length,
    items,
  };
}

export function listAvailableExpenseMonths(
  expenses: DriverExpense[],
  nowMs: number = Date.now(),
  minMonthsCount = 6,
): { monthKey: string; label: string; totalPaise: number; count: number }[] {
  const { year, month } = getIndiaDateParts(new Date(nowMs));
  const monthKeys = new Set<string>();
  for (let offset = 0; offset < minMonthsCount; offset += 1) {
    const mZero = year * 12 + (month - 1) - offset;
    const y = Math.floor(mZero / 12);
    const m = (mZero % 12) + 1;
    monthKeys.add(`${y}-${String(m).padStart(2, '0')}`);
  }
  for (const exp of expenses) {
    if (/^\d{4}-\d{2}/.test(exp.dateKey)) {
      monthKeys.add(exp.dateKey.slice(0, 7));
    }
  }
  return Array.from(monthKeys)
    .sort((a, b) => b.localeCompare(a))
    .map((monthKey) => {
      const summary = computeMonthExpenseSummary(expenses, monthKey);
      return {
        monthKey: summary.monthKey,
        label: summary.label,
        totalPaise: summary.totalPaise,
        count: summary.count,
      };
    });
}

export function getTopExpenseCategories(
  expenses: DriverExpense[],
  limit = 3,
): ExpenseCategory[] {
  const counts = new Map<ExpenseCategory, number>();
  for (const exp of expenses) {
    counts.set(exp.category, (counts.get(exp.category) ?? 0) + 1);
  }
  const ranked = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat]) => cat);

  const defaults: ExpenseCategory[] = ['fuel', 'food_tea', 'toll', 'cleaning'];
  for (const d of defaults) {
    if (!ranked.includes(d) && EXPENSE_CATEGORIES.some((c) => c.id === d)) {
      ranked.push(d);
    }
  }
  return ranked.slice(0, limit);
}

export function validateExpenseInput(input: {
  amountPaise: number;
  dateKey: string;
  todayKey?: string;
}): { valid: boolean; errorKey?: string } {
  const todayKey = input.todayKey ?? getIndiaDayKey(Date.now());
  if (!Number.isFinite(input.amountPaise) || input.amountPaise <= 0) {
    return { valid: false, errorKey: 'expenses.validation.amountRequired' };
  }
  if (input.amountPaise > MAX_EXPENSE_PAISE) {
    return { valid: false, errorKey: 'expenses.validation.amountTooHigh' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dateKey)) {
    return { valid: false, errorKey: 'expenses.validation.invalidDate' };
  }
  if (input.dateKey > todayKey) {
    return { valid: false, errorKey: 'expenses.validation.futureDate' };
  }
  return { valid: true };
}
