import { isDemoMode } from '../config/policy';
import { buildSeededExpenses } from '../mocks/expenseData';
import { DriverExpense } from '../types';
import { createUniqueId } from '../utils/id';
import { AppSliceCreator, ExpenseSlice } from './types';

function createInitialExpenses(): DriverExpense[] {
  if (process.env.EXPO_PUBLIC_DEMO_MODE === 'false' || !isDemoMode()) {
    return [];
  }
  return buildSeededExpenses('cab');
}

export const createExpenseSlice: AppSliceCreator<ExpenseSlice> = (set, get) => ({
  expenses: createInitialExpenses(),
  expensesLoading: false,
  expensesError: null,
  expenseDemoForceEmpty: false,
  expenseDemoForceError: false,

  addExpense(input) {
    const nowIso = new Date().toISOString();
    const created: DriverExpense = {
      ...input,
      id: createUniqueId('exp'),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    set((state) => ({
      expenses: [created, ...state.expenses],
      expenseDemoForceEmpty: false,
      expenseDemoForceError: false,
      expensesError: null,
    }));
    return created;
  },

  updateExpense(id, patch) {
    const target = get().expenses.find((e) => e.id === id);
    if (!target) return null;
    const updated: DriverExpense = {
      ...target,
      ...patch,
      id: target.id,
      createdAt: target.createdAt,
      updatedAt: new Date().toISOString(),
    };
    set((state) => ({
      expenses: state.expenses.map((e) => (e.id === id ? updated : e)),
    }));
    return updated;
  },

  deleteExpense(id) {
    set((state) => ({
      expenses: state.expenses.filter((e) => e.id !== id),
    }));
  },

  resetExpenseHistory() {
    const vehicleType = get().driver?.vehicle?.type ?? 'cab';
    set({
      expenses: isDemoMode() ? buildSeededExpenses(vehicleType) : [],
      expensesLoading: false,
      expensesError: null,
      expenseDemoForceEmpty: false,
      expenseDemoForceError: false,
    });
  },

  setExpenseDemoFlags(flags) {
    set((state) => ({
      expenseDemoForceEmpty: flags.empty ?? state.expenseDemoForceEmpty,
      expenseDemoForceError: flags.error ?? state.expenseDemoForceError,
      expensesError:
        (flags.error ?? state.expenseDemoForceError)
          ? 'Unable to load expense records right now.'
          : null,
    }));
  },

  retryLoadExpenses() {
    set({
      expensesLoading: false,
      expensesError: null,
      expenseDemoForceError: false,
    });
  },
});
