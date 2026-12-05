import React, { useEffect, useRef } from 'react';
import { Platform, UIManager, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MockMap, UnifiedMapProps } from './MockMap';

interface NativeMapsExports {
  default: React.ComponentType<
    Record<string, unknown> & { ref?: React.Ref<NativeMapHandle> }
  >;
  Marker: React.ComponentType<Record<string, unknown>>;
  Polyline: React.ComponentType<Record<string, unknown>>;
}

interface NativeMapHandle {
  animateToRegion: (
    region: {
      latitude: number;
      longitude: number;
      latitudeDelta: number;
      longitudeDelta: number;
    },
    duration?: number,
  ) => void;
}

function loadNativeMaps(): NativeMapsExports | null {
  if (Platform.OS === 'web') return null;
  try {
    const config = UIManager.getViewManagerConfig?.('AIRMap');
    if (!config) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-maps') as NativeMapsExports;
  } catch {
    return null;
  }
}

class MapErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function MapView(props: UnifiedMapProps) {
  const { colors, radii } = useTheme();
  const height = props.height ?? 240;
  const nativeMaps = loadNativeMaps();
  const mapRef = useRef<NativeMapHandle | null>(null);
  const previousRecenterSignal = useRef(props.recenterSignal);

  useEffect(() => {
    if (
      props.recenterSignal === undefined ||
      props.recenterSignal === previousRecenterSignal.current
    ) {
      return;
    }
    previousRecenterSignal.current = props.recenterSignal;
    mapRef.current?.animateToRegion(
      {
        latitude: props.driverCoords.latitude,
        longitude: props.driverCoords.longitude,
        latitudeDelta: 0.018,
        longitudeDelta: 0.018,
      },
      350,
    );
  }, [props.driverCoords.latitude, props.driverCoords.longitude, props.recenterSignal]);

  if (!nativeMaps) {
    return <MockMap {...props} />;
  }

  const RNMap = nativeMaps.default;
  const Marker = nativeMaps.Marker;
  const Polyline = nativeMaps.Polyline;
  const coordsList = [
    props.driverCoords,
    ...(props.pickup ? [props.pickup] : []),
    ...(props.drop ? [props.drop] : []),
  ];

  return (
    <MapErrorBoundary fallback={<MockMap {...props} />}>
      <View
        style={[
          {
            height,
            width: '100%',
            borderRadius: radii.lg,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: colors.border,
          },
          props.style,
        ]}
      >
        <RNMap
          style={{ flex: 1 }}
          ref={mapRef}
          initialRegion={{
            latitude: props.driverCoords.latitude,
            longitude: props.driverCoords.longitude,
            latitudeDelta: 0.035,
            longitudeDelta: 0.035,
          }}
          customMapStyle={[
            { elementType: 'geometry', stylers: [{ color: colors.mapBlock }] },
            { featureType: 'water', elementType: 'geometry', stylers: [{ color: colors.mapWater }] },
            { featureType: 'road', elementType: 'geometry', stylers: [{ color: colors.mapRoad }] },
            { elementType: 'labels.text.fill', stylers: [{ color: colors.textSecondary }] },
          ]}
          showsUserLocation={props.showDriverLocation ?? true}
        >
          {props.pickup ? (
            <Marker
              pinColor={colors.primary}
              coordinate={props.pickup}
              title="Pickup"
              description={props.pickup.address}
            />
          ) : null}
          {props.drop ? (
            <Marker
              pinColor={colors.primary}
              coordinate={props.drop}
              title="Drop"
              description={props.drop.address}
            />
          ) : null}
          {coordsList.length > 1 ? (
            <Polyline coordinates={coordsList} strokeColor={colors.primary} strokeWidth={4} />
          ) : null}
        </RNMap>
        {props.topLeftOverlay ? (
          <View style={{ position: 'absolute', top: 12, left: 12 }}>{props.topLeftOverlay}</View>
        ) : null}
        {props.topRightOverlay ? (
          <View style={{ position: 'absolute', top: 12, right: 12 }}>{props.topRightOverlay}</View>
        ) : null}
        {props.leftStackOverlay ? (
          <View style={{ position: 'absolute', bottom: 14, left: 12 }}>{props.leftStackOverlay}</View>
        ) : null}
      </View>
    </MapErrorBoundary>
  );
}
