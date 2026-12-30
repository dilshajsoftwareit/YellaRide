import { createRealAdapter } from '../services/api/realAdapter';
import { HttpClient } from '../services/api/httpClient';
import { Driver, Vehicle } from '../types';

describe('driver API contract alignment', () => {
  const api = createRealAdapter('https://example.invalid');
  afterEach(() => jest.restoreAllMocks());

  it('sends only vehicleId and preserves vehicle details after assignment', async () => {
    const vehicle: Vehicle = { id: 'v1', type: 'cab', registrationNumber: 'AP123', model: 'Demo', color: 'White' };
    const request = jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue({ driverId: 'd1', vehicleId: 'v1', assignedAt: '2026-12-30' });
    await expect(api.driver.updateVehicle(vehicle)).resolves.toEqual(vehicle);
    expect(request).toHaveBeenCalledWith('/api/v1/driver/vehicle', { method: 'PUT', body: { vehicleId: 'v1' } });
    request.mockResolvedValue({ vehicleId: 'v2' });
    await expect(api.driver.updateVehicle(vehicle)).rejects.toThrow('VEHICLE_ASSIGNMENT_NOT_CONFIRMED');
  });

  it('retains masked bank response without retaining raw credentials', async () => {
    const request = jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue({ maskedAccountNumber: 'XXXX1234', maskedUpiId: 'a***@upi' });
    const bank = { mode: 'bank' as const, accountNumber: '1234561234', upiId: 'alice@upi', verified: false };
    const saved = await api.driver.updateBankAccount(bank);
    expect(request).toHaveBeenCalledWith('/api/v1/driver/bank', expect.objectContaining({ method: 'PUT', body: expect.objectContaining({ accountNumber: bank.accountNumber, upiId: bank.upiId }) }));
    expect(saved).toMatchObject({ maskedAccountNumber: 'XXXX1234', maskedUpiId: 'a***@upi', verified: false });
    expect(saved.accountNumber).toBeUndefined();
    expect(saved.upiId).toBeUndefined();
  });

  it('returns the training acknowledgement rather than a driver object', async () => {
    const result = { success: true, trainingCompleted: true, completedAt: '2026-12-30' };
    const request = jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue(result);
    await expect(api.driver.completeTraining()).resolves.toEqual(result);
    expect(request).toHaveBeenCalledWith('/api/v1/driver/training/complete', { method: 'POST' });
  });

  it.each(['male', 'female', 'other', 'prefer_not_to_say'] as const)('accepts profile gender %s', async (gender) => {
    const request = jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue({ gender });
    await api.driver.updatePersonalDetails({ gender });
    expect(request).toHaveBeenCalledWith('/api/v1/driver/profile', { method: 'PATCH', body: { gender } });
  });

  it('rejects obsolete gender values without issuing a request', async () => {
    const request = jest.spyOn(HttpClient.prototype, 'request');
    await expect(api.driver.updatePersonalDetails({ gender: 'lgbtq' } as unknown as Partial<Driver>)).rejects.toThrow('INVALID_PROFILE_GENDER');
    expect(request).not.toHaveBeenCalled();
  });
});
