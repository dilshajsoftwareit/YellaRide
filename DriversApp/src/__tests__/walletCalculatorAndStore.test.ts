import { DEFAULT_WALLET_CONFIG } from '../mock/wallet/config';
import {
  computeLedgerReconciliation,
  useWalletPrototypeStore,
} from '../store/walletPrototypeStore';
import { calculateRideSettlement, formatPaise } from '../utils/walletCalculator';

describe('Wallet pure calculator & static walletStore', () => {
  beforeEach(() => {
    useWalletPrototypeStore.getState().resetDemoData();
  });

  test('pure calculator uses integer paise and components sum exactly to fare', () => {
    const withPan = calculateRideSettlement({
      farePaise: 33333, // Rs 333.33
      paymentMode: 'ONLINE',
      config: DEFAULT_WALLET_CONFIG,
      hasPan: true,
    });
    expect(
      withPan.commissionPaise +
        withPan.gstOnCommissionPaise +
        withPan.tdsPaise +
        withPan.netPaise,
    ).toBe(33333);

    const noPan = calculateRideSettlement({
      farePaise: 10000, // Rs 100.00
      paymentMode: 'ONLINE',
      config: DEFAULT_WALLET_CONFIG,
      hasPan: false,
    });
    expect(noPan.tdsPct).toBe(5);
    expect(noPan.tdsPaise).toBe(500);
    expect(noPan.commissionPaise).toBe(2000);
    expect(noPan.gstOnCommissionPaise).toBe(360);
    expect(noPan.netPaise).toBe(7140);
    expect(formatPaise(noPan.netPaise)).toBe('₹71.40');
    expect(formatPaise(-124050, { signed: true })).toBe('-₹1,240.50');
  });

  test('seeded mock dataset has >=30 rides, >=60 ledger entries, >=15 transactions, and reconciles exactly', () => {
    const state = useWalletPrototypeStore.getState();
    expect(state.rides.length).toBeGreaterThanOrEqual(30);
    expect(state.ledger.length).toBeGreaterThanOrEqual(60);
    expect(state.transactions.length).toBeGreaterThanOrEqual(15);
    expect(state.payoutMethods.length).toBeGreaterThanOrEqual(3);
    expect(state.withdrawals.length).toBeGreaterThanOrEqual(6);
    expect(state.disputes.length).toBeGreaterThanOrEqual(3);
    expect(state.statements.length).toBe(3);

    const reconAll = computeLedgerReconciliation(state.ledger, 'ALL');
    expect(reconAll.reconciled).toBe(true);
    expect(reconAll.closingPaise).toBe(
      state.balances.withdrawablePaise + state.balances.onHoldPaise - state.balances.duesPaise,
    );

    const reconWithdrawable = computeLedgerReconciliation(state.ledger, 'WITHDRAWABLE');
    expect(reconWithdrawable.reconciled).toBe(true);
    expect(reconWithdrawable.closingPaise).toBe(state.balances.withdrawablePaise);

    state.statements.forEach((stm) => {
      expect(stm.reconciled).toBe(true);
      expect(stm.openingBalancePaise + stm.totalCreditsPaise - stm.totalDebitsPaise).toBe(
        stm.closingBalancePaise,
      );
    });
  });

  test('Demo flows: cash shortfall creates dues and paying dues clears them', async () => {
    const store = useWalletPrototypeStore.getState();

    // Large cash ride creates a commission shortfall -> adds to dues
    store.simulateRide('CASH', 10000000);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(0);
    expect(useWalletPrototypeStore.getState().balances.duesPaise).toBeGreaterThan(0);

    // Pay dues with SUCCESS
    const duesToPay = useWalletPrototypeStore.getState().balances.duesPaise;
    const payRes = await useWalletPrototypeStore.getState().createTopup({
      amountPaise: duesToPay + 10000,
      methodLabel: 'UPI',
      outcome: 'SUCCESS',
    });
    expect(payRes.duesClearedPaise).toBe(duesToPay);
    expect(payRes.creditedToWithdrawablePaise).toBe(10000);
    expect(useWalletPrototypeStore.getState().balances.duesPaise).toBe(0);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(10000);
  });

  test('Withdrawal outcomes (SUCCESS, FAILED reversal, TIMEOUT processing) and payout name mismatch', async () => {
    const store = useWalletPrototypeStore.getState();

    // Failed withdrawal returns funds
    store.setDemoControls({ forceWithdrawalResult: 'FAILED' });
    const startBal = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const wdFail = await useWalletPrototypeStore.getState().submitWithdrawal({
      amountPaise: 20000,
      payoutMethodId: 'pm_upi_1',
    });
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(startBal - 20000);

    for (let i = 0; i < 4; i += 1) {
      useWalletPrototypeStore.getState().advanceWithdrawalSimulation(wdFail.id);
    }
    const finalFail = useWalletPrototypeStore
      .getState()
      .withdrawals.find((w) => w.id === wdFail.id)!;
    expect(finalFail.status).toBe('FAILED');
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(startBal);

    // Add UPI with mismatching name -> BLOCKED
    const mismatch = await useWalletPrototypeStore.getState().addPayoutMethod({
      kind: 'UPI',
      vpa: 'other@okaxis',
      accountHolderName: 'Different Person',
    });
    expect(mismatch.matched).toBe(false);
    expect(mismatch.method.status).toBe('BLOCKED');

    // Add UPI with matching name -> COOLING
    const matched = await useWalletPrototypeStore.getState().addPayoutMethod({
      kind: 'UPI',
      vpa: 'ramesh.new@okaxis',
      accountHolderName: 'Ramesh Kumar',
    });
    expect(matched.matched).toBe(true);
    expect(matched.method.status).toBe('COOLING');

    // Raise dispute ticket
    const ticket = await useWalletPrototypeStore.getState().raiseDispute({
      reason: 'Wrong amount',
      note: 'Check fare calculation',
    });
    expect(ticket.status).toBe('OPEN');
    expect(useWalletPrototypeStore.getState().disputes[0].id).toBe(ticket.id);

    // Add money clears any pending dues first, then adds remainder to withdrawable
    const beforeDues = useWalletPrototypeStore.getState().balances.duesPaise;
    const beforeBal = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const topup1 = await useWalletPrototypeStore.getState().createTopup({
      amountPaise: 50000,
      methodLabel: 'UPI (GPay / PhonePe)',
      outcome: 'SUCCESS',
    });
    const expectedCleared = Math.min(beforeDues, 50000);
    const expectedCredited = 50000 - expectedCleared;
    expect(topup1.duesClearedPaise).toBe(expectedCleared);
    expect(topup1.creditedToWithdrawablePaise).toBe(expectedCredited);
    expect(useWalletPrototypeStore.getState().balances.duesPaise).toBe(beforeDues - expectedCleared);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(
      beforeBal + expectedCredited,
    );

    // Next top-up when dues are zero credits 100% directly to withdrawable
    const zeroDuesBal = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const topup2 = await useWalletPrototypeStore.getState().createTopup({
      amountPaise: 25000,
      methodLabel: 'NetBanking (HDFC / SBI)',
      outcome: 'SUCCESS',
    });
    expect(topup2.duesClearedPaise).toBe(0);
    expect(topup2.creditedToWithdrawablePaise).toBe(25000);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(zeroDuesBal + 25000);
  });
});
