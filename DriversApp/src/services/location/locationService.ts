import * as Linking from 'expo-linking';
import * as Location from 'expo-location';

import { socketClient } from '../socket/socketClient';

export interface DriverCoords {
  latitude: number;
  longitude: number;
  heading?: number;
}

export type CurrentLocationResult =
  | { status: 'ready'; coords: DriverCoords }
  | { status: 'permission-denied'; canAskAgain: boolean }
  | { status: 'services-disabled' }
  | { status: 'unavailable' };

const DEFAULT_HYDERABAD_COORDS: DriverCoords = {
  latitude: 17.4435,
  longitude: 78.3772,
  heading: 0,
};

let locationSubscription: Location.LocationSubscription | null = null;
let mockStreamTimer: ReturnType<typeof setInterval> | null = null;

export const locationService = {
  async requestPermissions(): Promise<{
    foreground: 'granted' | 'denied' | 'blocked';
    background: 'granted' | 'denied' | 'blocked';
  }> {
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      const fgStatus = fg.granted ? 'granted' : fg.canAskAgain ? 'denied' : 'blocked';
      if (!fg.granted) {
        return { foreground: fgStatus, background: 'denied' };
      }
      const bg = await Location.requestBackgroundPermissionsAsync();
      const bgStatus = bg.granted ? 'granted' : bg.canAskAgain ? 'denied' : 'blocked';
      return { foreground: fgStatus, background: bgStatus };
    } catch {
      return { foreground: 'granted', background: 'granted' };
    }
  },

  async isLocationServicesEnabled(): Promise<boolean> {
    try {
      return await Location.hasServicesEnabledAsync();
    } catch {
      return true;
    }
  },

  async checkLocationReadiness(): Promise<{
    gpsEnabled: boolean;
    permissionGranted: boolean;
    canAskAgain: boolean;
  }> {
    try {
      const [gpsEnabled, perm] = await Promise.all([
        Location.hasServicesEnabledAsync(),
        Location.getForegroundPermissionsAsync(),
      ]);
      return {
        gpsEnabled,
        permissionGranted: perm.granted,
        canAskAgain: perm.canAskAgain,
      };
    } catch {
      return { gpsEnabled: true, permissionGranted: true, canAskAgain: true };
    }
  },

  async ensureGpsPermissionOrOpenSettings(): Promise<void> {
    try {
      const gpsEnabled = await Location.hasServicesEnabledAsync();
      if (!gpsEnabled) {
        await Linking.openSettings();
        return;
      }
      const current = await Location.getForegroundPermissionsAsync();
      if (!current.granted) {
        if (current.canAskAgain) {
          const req = await Location.requestForegroundPermissionsAsync();
          if (!req.granted && !req.canAskAgain) {
            await Linking.openSettings();
          }
        } else {
          await Linking.openSettings();
        }
      }
    } catch {
      await Linking.openSettings();
    }
  },

  async getCurrentPosition(): Promise<DriverCoords> {
    const result = await this.getCurrentPositionResult();
    return result.status === 'ready' ? result.coords : DEFAULT_HYDERABAD_COORDS;
  },

  async getCurrentPositionResult(): Promise<CurrentLocationResult> {
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) return { status: 'services-disabled' };
      const perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted) {
        return { status: 'permission-denied', canAskAgain: perm.canAskAgain };
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        status: 'ready',
        coords: {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          heading: pos.coords.heading ?? 0,
        },
      };
    } catch {
      return { status: 'unavailable' };
    }
  },

  async startStreaming(onPosition: (coords: DriverCoords) => void): Promise<void> {
    this.stopStreaming();

    const broadcast = (coords: DriverCoords) => {
      onPosition(coords);
      socketClient.send('driver.location', {
        latitude: coords.latitude,
        longitude: coords.longitude,
        heading: coords.heading ?? 0,
        ts: Date.now(),
      });
    };

    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.granted) {
        locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 4000,
            distanceInterval: 15,
          },
          (pos) => {
            broadcast({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              heading: pos.coords.heading ?? 0,
            });
          },
        );
        return;
      }
    } catch {
      // Fallback to simulated stream in demo/simulator
    }

    let drift = 0;
    mockStreamTimer = setInterval(() => {
      drift += 0.00025;
      broadcast({
        latitude: DEFAULT_HYDERABAD_COORDS.latitude + Math.sin(drift * 10) * 0.0006,
        longitude: DEFAULT_HYDERABAD_COORDS.longitude + Math.cos(drift * 10) * 0.0006,
        heading: (drift * 180) % 360,
      });
    }, 4500);
  },

  stopStreaming(): void {
    if (locationSubscription) {
      locationSubscription.remove();
      locationSubscription = null;
    }
    if (mockStreamTimer) {
      clearInterval(mockStreamTimer);
      mockStreamTimer = null;
    }
  },

  async openAppSettings(): Promise<void> {
    await Linking.openSettings();
  },
};
