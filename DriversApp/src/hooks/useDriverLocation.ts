import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { locationService } from '../services/location/locationService';
import { useAppStore } from '../store/useAppStore';

export function useDriverLocation() {
  const isOnline = useAppStore((s) => Boolean(s.driver?.isOnline));
  const gpsEnabled = useAppStore((s) => s.gpsEnabled);
  const setCoords = useAppStore((s) => s.setCoords);
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'permission-denied' | 'services-disabled' | 'unavailable'
  >('loading');
  const [locationRevision, setLocationRevision] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const activeRef = useRef(false);

  const applyResult = useCallback((result: Awaited<ReturnType<typeof locationService.getCurrentPositionResult>>) => {
    if (activeRef.current) {
      if (result.status === 'ready') {
        setCoords(result.coords);
        setLocationRevision((revision) => revision + 1);
      }
      setStatus(result.status);
    }
  }, [setCoords]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await locationService.getCurrentPositionResult();
      applyResult(result);
      return result;
    } finally {
      setRefreshing(false);
    }
  }, [applyResult]);

  useEffect(() => {
    activeRef.current = true;
    void (async () => {
      const result = await locationService.getCurrentPositionResult();
      applyResult(result);
    })();

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refresh();
    });

    if (isOnline && gpsEnabled) {
      void locationService.startStreaming((pos) => {
        if (activeRef.current) setCoords(pos);
      });
    } else {
      locationService.stopStreaming();
    }

    return () => {
      activeRef.current = false;
      appStateSubscription.remove();
      locationService.stopStreaming();
    };
  }, [isOnline, gpsEnabled, refresh, applyResult, setCoords]);

  return { status, refresh, locationRevision, refreshing };
}
