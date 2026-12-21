import React, { forwardRef } from 'react';
import { View, type ViewProps } from 'react-native';
import { colors } from '../theme/colors';

export type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

const MapView = forwardRef<any, ViewProps & {
  initialRegion?: Region;
  region?: Region;
  onRegionChangeComplete?: (region: Region) => void;
}>((props, ref) => {
  React.useImperativeHandle(ref, () => ({
    animateToRegion: () => {},
    fitToCoordinates: () => {},
  }));

  return (
    <View
      {...props}
      style={[
        {
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.background,
        },
        props.style,
      ]}
    />
  );
});

MapView.displayName = 'MapView';

export const Marker = (_props: any) => null;
export const Polyline = (_props: any) => null;
export const Circle = (_props: any) => null;

export default MapView;
