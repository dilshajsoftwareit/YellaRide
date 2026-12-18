// Runtime validation coverage for intercity reservation availability.
import { describe, expect, it } from 'vitest';
import { coordinateLocation } from '../data/intercityLocations';
import { isReservationAvailable } from './intercityReservationAvailability';

describe('intercity reservation availability', () => {
  it('allows supported Visakhapatnam to Anakapalli trips regardless of legacy flags', () => {
    const pickup = coordinateLocation(17.6868, 83.2185, 'Visakhapatnam', 'Visakhapatnam, Andhra Pradesh', 'search');
    const destination = coordinateLocation(17.6913, 83.0037, 'Anakapalli', 'Anakapalli, Andhra Pradesh', 'search');

    expect(isReservationAvailable(pickup, destination)).toEqual({
      available: true,
      reason: 'Pick a date and time',
    });
  });

  it('normalizes city suffixes and aliases when rejecting same-city trips', () => {
    const pickup = coordinateLocation(17.6868, 83.2185, 'Visakhapatnam Urban', 'Visakhapatnam, Andhra Pradesh', 'search');
    const destination = coordinateLocation(17.6913, 83.0037, 'Vizag', 'Visakhapatnam district', 'search');

    expect(isReservationAvailable(pickup, destination)).toEqual({
      available: false,
      reason: 'Pickup and destination must be different cities',
    });
  });

  it('reports the pickup service-area reason for an unsupported pickup', () => {
    const pickup = coordinateLocation(28.6139, 77.209, 'Delhi', 'Delhi, India', 'search');
    const destination = coordinateLocation(17.6913, 83.0037, 'Anakapalli', 'Anakapalli, Andhra Pradesh', 'search');

    expect(isReservationAvailable(pickup, destination)).toEqual({
      available: false,
      reason: 'Not available for this pickup location',
    });
  });
});
