import { IconName } from '../components/Icon';
import { ColorPalette } from '../theme/colors';
import { ExpenseCategory } from '../types';

export interface ExpenseCategoryMeta {
  id: ExpenseCategory;
  labelKey: string;
  icon: IconName;
  colorKey: keyof Pick<
    ColorPalette,
    | 'primary'
    | 'accent'
    | 'online'
    | 'warning'
    | 'danger'
    | 'info'
    | 'chartYellow'
    | 'chartTeal'
    | 'chartPink'
    | 'chartIndigo'
    | 'chartOrange'
    | 'chartEmerald'
    | 'chartSlate'
  >;
}

export const EXPENSE_CATEGORIES: readonly ExpenseCategoryMeta[] = [
  { id: 'fuel', labelKey: 'expenses.categories.fuel', icon: 'Fuel', colorKey: 'chartOrange' },
  { id: 'toll', labelKey: 'expenses.categories.toll', icon: 'Route', colorKey: 'primary' },
  { id: 'parking', labelKey: 'expenses.categories.parking', icon: 'CircleParking', colorKey: 'info' },
  { id: 'maintenance', labelKey: 'expenses.categories.maintenance', icon: 'Wrench', colorKey: 'chartIndigo' },
  { id: 'insurance', labelKey: 'expenses.categories.insurance', icon: 'ShieldCheck', colorKey: 'chartTeal' },
  { id: 'challan', labelKey: 'expenses.categories.challan', icon: 'AlertTriangle', colorKey: 'danger' },
  { id: 'emi_rent', labelKey: 'expenses.categories.emi_rent', icon: 'Car', colorKey: 'accent' },
  { id: 'cleaning', labelKey: 'expenses.categories.cleaning', icon: 'Droplets', colorKey: 'chartEmerald' },
  { id: 'phone_data', labelKey: 'expenses.categories.phone_data', icon: 'Smartphone', colorKey: 'chartPink' },
  { id: 'food_tea', labelKey: 'expenses.categories.food_tea', icon: 'Utensils', colorKey: 'chartYellow' },
  { id: 'other', labelKey: 'expenses.categories.other', icon: 'Tag', colorKey: 'chartSlate' },
] as const;

export const EXPENSE_CATEGORY_MAP: Record<ExpenseCategory, ExpenseCategoryMeta> =
  EXPENSE_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<ExpenseCategory, ExpenseCategoryMeta>,
  );

export const MAX_EXPENSE_PAISE = 10_000_000; // ₹1,00,000 sensible single-entry cap
