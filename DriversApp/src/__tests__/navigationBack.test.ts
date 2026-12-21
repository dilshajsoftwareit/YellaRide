import { pushScreen, safeGoBack } from '../navigation/safeGoBack';

interface StackFrame {
  name: string;
  params?: Record<string, unknown>;
}

function createMockStackNavigation(initialRoute: string) {
  const stack: StackFrame[] = [{ name: initialRoute }];

  const navigation = {
    getStack: () => stack.map((s) => s.name),
    canGoBack: () => stack.length > 1,
    goBack: () => {
      if (stack.length > 1) {
        stack.pop();
      }
    },
    push: (name: string, params?: Record<string, unknown>) => {
      stack.push({ name, params });
    },
    replace: (name: string, params?: Record<string, unknown>) => {
      stack[stack.length - 1] = { name, params };
    },
    navigate: (name: string, params?: Record<string, unknown>) => {
      const existingIdx = stack.findIndex((f) => f.name === name);
      if (existingIdx >= 0) {
        stack.splice(existingIdx + 1);
        stack[existingIdx] = { name, params };
      } else {
        stack.push({ name, params });
      }
    },
  };

  return navigation;
}

describe('safeGoBack and stack navigation', () => {
  it('uses the local Account fallback instead of popping to a previous tab', () => {
    const goBack = jest.fn();
    const replace = jest.fn();
    const nav = {
      canGoBack: () => true,
      goBack, replace,
      getState: () => ({ type: 'stack', index: 0, routeNames: ['Account', 'Settings'], routes: [{ name: 'Settings' }] }),
    };
    expect(safeGoBack(nav, 'Account')).toBe(true);
    expect(replace).toHaveBeenCalledWith('Account');
    expect(goBack).not.toHaveBeenCalled();
  });

  it('returns to Account through the actual earnings and wallet history', () => {
    const nav = createMockStackNavigation('Account');
    pushScreen(nav, 'Earnings');
    pushScreen(nav, 'WalletHome');
    pushScreen(nav, 'WalletPayoutMethods');
    safeGoBack(nav, 'WalletHome');
    safeGoBack(nav, 'Earnings');
    safeGoBack(nav, 'Account');
    expect(nav.getStack()).toEqual(['Account']);
  });

  it('WalletHome -> ExpensesHome -> AddExpense -> back -> back lands on WalletHome', () => {
    const nav = createMockStackNavigation('Earnings');

    // User opens WalletHome from Earnings
    pushScreen(nav, 'WalletHome');
    expect(nav.getStack()).toEqual(['Earnings', 'WalletHome']);

    // User opens ExpensesHome from WalletHome
    pushScreen(nav, 'ExpensesHome');
    expect(nav.getStack()).toEqual(['Earnings', 'WalletHome', 'ExpensesHome']);

    // User opens AddExpense from ExpensesHome
    pushScreen(nav, 'AddExpense', { presetCategory: 'fuel' });
    expect(nav.getStack()).toEqual(['Earnings', 'WalletHome', 'ExpensesHome', 'AddExpense']);

    // First back (from AddExpense) -> lands on ExpensesHome
    safeGoBack(nav, 'ExpensesHome');
    expect(nav.getStack()).toEqual(['Earnings', 'WalletHome', 'ExpensesHome']);

    // Second back (from ExpensesHome) -> lands on WalletHome
    safeGoBack(nav, 'Earnings');
    expect(nav.getStack()).toEqual(['Earnings', 'WalletHome']);
  });

  it('safeGoBack falls back to fallbackRoute when canGoBack() is false (deep link / cross-tab reset)', () => {
    const nav = createMockStackNavigation('ExpensesHome');
    expect(nav.canGoBack()).toBe(false);

    const handled = safeGoBack(nav, 'WalletHome');
    expect(handled).toBe(true);
    expect(nav.getStack()).toEqual(['WalletHome']);
  });

  it('pushScreen pushes duplicate-free forward history even if screen was earlier in stack', () => {
    const nav = createMockStackNavigation('WalletHome');
    pushScreen(nav, 'ExpensesHome');
    pushScreen(nav, 'ExpenseHistory');
    pushScreen(nav, 'ExpenseDetail', { expenseId: 'exp_1' });
    pushScreen(nav, 'AddExpense', { expenseId: 'exp_1' });

    safeGoBack(nav, 'ExpensesHome');
    expect(nav.getStack()[nav.getStack().length - 1]).toBe('ExpenseDetail');

    safeGoBack(nav, 'ExpensesHome');
    expect(nav.getStack()[nav.getStack().length - 1]).toBe('ExpenseHistory');

    safeGoBack(nav, 'ExpensesHome');
    expect(nav.getStack()[nav.getStack().length - 1]).toBe('ExpensesHome');

    safeGoBack(nav, 'Earnings');
    expect(nav.getStack()).toEqual(['WalletHome']);
  });

  it('Account -> ChangeVehicle -> VehicleDetails -> back -> back returns cleanly to Account (Profile)', () => {
    const nav = createMockStackNavigation('Account');

    pushScreen(nav, 'ChangeVehicle');
    expect(nav.getStack()).toEqual(['Account', 'ChangeVehicle']);

    pushScreen(nav, 'VehicleDetails', { isReupload: true, inAccountFlow: true });
    expect(nav.getStack()).toEqual(['Account', 'ChangeVehicle', 'VehicleDetails']);

    safeGoBack(nav, 'ChangeVehicle');
    expect(nav.getStack()).toEqual(['Account', 'ChangeVehicle']);

    safeGoBack(nav, 'Account');
    expect(nav.getStack()).toEqual(['Account']);
  });
});
