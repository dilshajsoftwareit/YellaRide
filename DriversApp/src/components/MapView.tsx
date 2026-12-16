import React from 'react';
import { View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { LiveNavMap, MapMarker, vehicleKindFromType } from './LiveNavMap';
import { UnifiedMapProps } from './MockMap';

/**
 * The app-wide map. Every screen that shows a map goes through this component, so they all
 * get the same live map: real streets, your vehicle moving in real time and the route.
 */
export function MapView(props: UnifiedMapProps) {
  const { colors, radii } = useTheme();
  const vehicleType = useAppStore((s) => s.driver?.vehicle?.type);
  const height = props.height ?? 240;
  const showDriver = props.showDriverLocation ?? true;

  // The route goes to the drop-off when there is one, otherwise to the pickup.
  const destination = props.drop ?? props.pickup;
  const markers: MapMarker[] = [];
  if (props.pickup && props.drop) {
    markers.push({
      latitude: props.pickup.latitude,
      longitude: props.pickup.longitude,
      color: '#16A34A',
    });
  }
  const hotspots = props.hotspots?.map((z) => ({
    latitude: z.latitude,
    longitude: z.longitude,
    label: z.multiplier,
  }));

  return (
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
      <LiveNavMap
        driverCoords={showDriver ? props.driverCoords : null}
        destination={destination}
        markers={markers}
        hotspots={hotspots}
        vehicleKind={vehicleKindFromType(vehicleType as string | undefined)}
        height={height}
        zoom={hotspots && hotspots.length > 0 ? 15 : 16}
        // Small previews let the page scroll over them; bigger maps can be dragged.
        interactive={height >= 200}
        showBanner={false}
        recenterSignal={props.recenterSignal}
        topLeftOverlay={props.topLeftOverlay}
        topRightOverlay={props.topRightOverlay}
        leftStackOverlay={props.leftStackOverlay}
        style={{ borderRadius: radii.lg }}
      />
    </View>
  );
}