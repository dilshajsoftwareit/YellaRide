import { DriverExpense, VehicleType } from '../types';
import { getIndiaDateParts, getIndiaDayKey } from '../utils/istDate';
import { addIndiaDays } from '../utils/streak';

/**
 * Generates realistic 6-month historical driver expense seed anchored to the current IST date
 * so ExpensesHome and ExpenseHistory are richly populated in demo mode.
 */
export function buildSeededExpenses(
  vehicleType: VehicleType = 'cab',
  nowMs: number = Date.now(),
): DriverExpense[] {
  const todayKey = getIndiaDayKey(nowMs);
  const { year, month, day } = getIndiaDateParts(new Date(nowMs));
  const out: DriverExpense[] = [];

  const push = (
    id: string,
    dateKey: string,
    category: DriverExpense['category'],
    amountPaise: number,
    paymentMode: DriverExpense['paymentMode'],
    note: string,
    recurring: DriverExpense['recurring'] = 'none',
  ) => {
    const iso = `${dateKey}T10:30:00.000Z`;
    out.push({
      id,
      amountPaise,
      category,
      dateKey,
      paymentMode,
      note,
      vehicleType,
      recurring,
      createdAt: iso,
      updatedAt: iso,
    });
  };

  // Current week / recent days (clamped safely to <= todayKey)
  push('exp_recent_1', todayKey, 'fuel', 65_000, 'upi', 'HPCL Fuel / CNG refill');
  push('exp_recent_2', todayKey, 'food_tea', 12_000, 'cash', 'Lunch & masala chai');
  push('exp_recent_3', addIndiaDays(todayKey, -1), 'toll', 9_500, 'wallet', 'ORR Exit 14 FASTag');
  push('exp_recent_4', addIndiaDays(todayKey, -2), 'fuel', 54_000, 'upi', 'IndianOil pump');
  push('exp_recent_5', addIndiaDays(todayKey, -3), 'cleaning', 15_000, 'cash', 'Interior & exterior wash');
  push('exp_recent_6', addIndiaDays(todayKey, -4), 'parking', 6_000, 'upi', 'RGIA Arrival Bay parking');

  // Seed last 6 months (offset 0 = current month earlier days, offsets 1..5 = prior 5 months)
  for (let offset = 0; offset < 6; offset += 1) {
    const d = new Date(Date.UTC(year, month - 1 - offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const prefix = `${y}-${String(m).padStart(2, '0')}`;
    const maxDay = offset === 0 ? Math.max(1, day - 5) : 26;

    const dayA = String(Math.min(maxDay, 4)).padStart(2, '0');
    const dayB = String(Math.min(maxDay, 9)).padStart(2, '0');
    const dayC = String(Math.min(maxDay, 14)).padStart(2, '0');
    const dayD = String(Math.min(maxDay, 19)).padStart(2, '0');
    const dayE = String(Math.min(maxDay, 24)).padStart(2, '0');

    if (offset > 0 || day > 5) {
      push(
        `exp_m${offset}_fuel1`,
        `${prefix}-${dayA}`,
        'fuel',
        118_000 + offset * 7_500,
        'upi',
        'Fuel / CNG refill',
      );
      push(
        `exp_m${offset}_emi`,
        `${prefix}-${dayB}`,
        'emi_rent',
        vehicleType === 'cab' ? 450_000 : vehicleType === 'auto' ? 240_000 : 140_000,
        'upi',
        'Monthly vehicle EMI',
        'monthly',
      );
      push(
        `exp_m${offset}_phone`,
        `${prefix}-${dayC}`,
        'phone_data',
        29_900,
        'upi',
        '4G unlimited driver data pack',
        'monthly',
      );
    }

    if (offset > 0) {
      push(
        `exp_m${offset}_fuel2`,
        `${prefix}-${dayD}`,
        'fuel',
        112_000 + offset * 4_000,
        'card',
        'Mid-month fuel top-up',
      );
      push(
        `exp_m${offset}_toll`,
        `${prefix}-${dayD}`,
        'toll',
        24_500 + offset * 1_500,
        'wallet',
        'Airport & ORR highway tolls',
      );
      push(
        `exp_m${offset}_food`,
        `${prefix}-${dayE}`,
        'food_tea',
        42_000 + offset * 2_000,
        'cash',
        'Shift meals & tea',
      );
      push(
        `exp_m${offset}_clean`,
        `${prefix}-${dayE}`,
        'cleaning',
        25_000,
        'cash',
        'Full cab wash & polish',
        'weekly',
      );
    }

    if (offset === 2) {
      push(
        `exp_m${offset}_maint`,
        `${prefix}-16`,
        'maintenance',
        185_000,
        'card',
        'Engine oil, filter & brake pad service',
      );
    }
    if (offset === 4) {
      push(
        `exp_m${offset}_ins`,
        `${prefix}-11`,
        'insurance',
        320_000,
        'upi',
        'Quarterly commercial policy installment',
      );
      push(
        `exp_m${offset}_challan`,
        `${prefix}-21`,
        'challan',
        50_000,
        'upi',
        'No-parking e-challan settled',
      );
    }
  }

  return out.sort((a, b) =>
    b.dateKey !== a.dateKey
      ? b.dateKey.localeCompare(a.dateKey)
      : b.createdAt.localeCompare(a.createdAt),
  );
}
