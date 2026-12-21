import { afterEach, describe, expect, it, vi } from 'vitest';
import { getFares } from './fares';

describe('fare estimates with route stops', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('includes each stop leg in distance and fare estimates', async () => {
    vi.useFakeTimers();
    const pickup = { latitude: 17.7, longitude: 83.3 };
    const destination = { latitude: 17.71, longitude: 83.31 };
    const stop = { latitude: 17.8, longitude: 83.4 };

    const directRequest = getFares(pickup, destination);
    await vi.advanceTimersByTimeAsync(600);
    const direct = await directRequest;

    const stopRequest = getFares(pickup, destination, [stop]);
    await vi.advanceTimersByTimeAsync(600);
    const viaStop = await stopRequest;

    expect(viaStop.km).toBeGreaterThan(direct.km);
    expect(viaStop.options[0].fare).toBeGreaterThan(direct.options[0].fare);
  });
});
