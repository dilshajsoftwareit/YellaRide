import { createMockPaymentProviderApi } from '../services/wallet/mockWalletApis';

const input = {
  purpose: 'RIDE_PAYMENT' as const,
  referenceId: 'ride-switch-test',
  amountPaise: 29100,
  method: 'UPI' as const,
  methodLabel: 'UPI QR',
  nowMs: 1760000000000,
};

describe('Ride payment method switching', () => {
  it('invalidates an unpaid demo UPI QR when switching to Cash', async () => {
    const provider = createMockPaymentProviderApi();
    const { order } = await provider.createOrder(input);
    const cancelled = await provider.cancelRideOrder(input.referenceId);
    expect(cancelled).toMatchObject({ orderId: order.orderId, state: 'EXPIRED', failureReason: 'PAYMENT_METHOD_CHANGED' });
    expect(provider.listPendingOrders()).toEqual([]);
    const late = await provider.applyWebhookEvent(order.orderId, 'SUCCESS', undefined, input.nowMs + 1000);
    expect(late.state).toBe('EXPIRED');
  });

  it('generates a fresh QR when the passenger changes back to UPI', async () => {
    const provider = createMockPaymentProviderApi();
    const { order: first } = await provider.createOrder(input);
    await provider.cancelRideOrder(input.referenceId);
    const { order: second } = await provider.createOrder(input);
    expect(second.orderId).not.toBe(first.orderId);
    expect(second.upiUri).not.toBe(first.upiUri);
    expect(second.state).toBe('PENDING');
    expect((await provider.createOrder(input)).order.orderId).toBe(second.orderId);
    expect((await provider.applyWebhookEvent(first.orderId, 'SUCCESS', undefined, input.nowMs + 1)).state).toBe('EXPIRED');
    expect(provider.getOrder(second.orderId)?.state).toBe('PENDING');
  });

  it('does not cancel or replace a settled UPI payment', async () => {
    const provider = createMockPaymentProviderApi();
    const { order } = await provider.createOrder(input);
    await provider.applyWebhookEvent(order.orderId, 'SUCCESS', undefined, input.nowMs + 100);
    expect((await provider.cancelRideOrder(input.referenceId))?.state).toBe('SUCCESS');
    expect((await provider.createOrder(input)).order.orderId).toBe(order.orderId);
  });

  it('does not touch another ride or a wallet top-up while cancelling a QR', async () => {
    const provider = createMockPaymentProviderApi();
    const { order: topUp } = await provider.createOrder({ ...input, purpose: 'WALLET_TOPUP' });
    const { order: otherRide } = await provider.createOrder({ ...input, referenceId: 'different-ride' });
    expect(await provider.cancelRideOrder(input.referenceId)).toBeUndefined();
    expect(provider.getOrder(topUp.orderId)?.state).toBe('PENDING');
    expect(provider.getOrder(otherRide.orderId)?.state).toBe('PENDING');
  });

  it('preserves cancellation across hydration and never reuses a cancelled QR ID', async () => {
    const provider = createMockPaymentProviderApi();
    const { order } = await provider.createOrder(input);
    const cancelled = await provider.cancelRideOrder(input.referenceId);
    const restored = createMockPaymentProviderApi();
    restored.hydrateOrders([cancelled!]);
    const { order: retry } = await restored.createOrder(input);
    expect(retry.orderId).not.toBe(order.orderId);
    expect((await restored.applyWebhookEvent(order.orderId, 'SUCCESS', undefined, input.nowMs + 100)).state).toBe('EXPIRED');
  });
});
