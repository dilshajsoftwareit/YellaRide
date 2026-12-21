import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { View, Text, PanResponder, type ViewStyle, type StyleProp } from 'react-native';
import Svg, { Circle as Dot, Polyline as Line, Path } from 'react-native-svg';
import { defaultRegion } from '../data/places';

type Region = typeof defaultRegion;
type Point = Pick<Region, 'latitude' | 'longitude'>;
type Props = {
  style?: StyleProp<ViewStyle>;
  initialRegion?: Region;
  region?: Region;
  children?: React.ReactNode;
  onRegionChangeComplete?: (region: Region) => void;
};

export const PROVIDER_GOOGLE = 'google';
export const Marker = () => null;
export const Polyline = () => null;
export const Circle = () => null;

const DemoMap = forwardRef((props: Props, ref) => {
  const [center, setCenter] = useState(props.initialRegion ?? defaultRegion);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const booking = React.Children.toArray(props.children).some(child =>
    React.isValidElement<{title?: string}>(child) && child.props.title === 'Pickup'
  );
  const r = props.region ?? center;
  function move(next: Region) {
    setCenter(next);
    props.onRegionChangeComplete?.(next);
  }
  useImperativeHandle(ref, () => ({
    animateToRegion: move,
    fitToCoordinates(points: Point[]) {
      if (!points.length) return;
      const lat = points.map(p => p.latitude);
      const lon = points.map(p => p.longitude);
      const mid = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2;
      const span = (a: number[]) => Math.max(0.01, (Math.max(...a) - Math.min(...a)) * 2);
      setCenter({ latitude: mid(lat), longitude: mid(lon), latitudeDelta: span(lat), longitudeDelta: span(lon) });
    },
  }));
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: () => !!props.onRegionChangeComplete,
    onPanResponderRelease: (_, {dx, dy}) => move({
      ...r, latitude: r.latitude + dy * r.latitudeDelta / size.height,
      longitude: r.longitude - dx * r.longitudeDelta / size.width,
    }),
  });
  const x = (p: Point) => size.width * (0.5 + (p.longitude - r.longitude) / r.longitudeDelta);
  const y = (p: Point) => {
    const offset = (p.latitude - r.latitude) / r.latitudeDelta;
    return booking ? size.height * (0.202 - offset * 0.079) : size.height * (0.5 - offset);
  };
  return <View style={[props.style, {backgroundColor:'#e1f2fa', overflow:'hidden'}]}
    onLayout={e => setSize(e.nativeEvent.layout)} {...pan.panHandlers}>
    <Svg width="100%" height="100%">
      {Array.from({length: 22}, (_, i) => <Path key={i} stroke="white" strokeWidth={6}
        d={'M0 ' + i*60 + ' l650 -180 M' + i*55 + ' 0 l-300 1400'} />)}
      {React.Children.map(props.children, child => {
        if (!React.isValidElement<{title?: string; coordinate?: Point; coordinates?: Point[]}>(child)) return null;
        const {coordinate: p, coordinates} = child.props;
        if (coordinates) return <Line points={coordinates.map(q => x(q)+','+y(q)).join(' ')}
          fill="none" stroke="#145aca" strokeWidth={4} />;
        return p ? <Dot cx={x(p)} cy={y(p)} r={9} fill={child.props.title === 'Pickup' ? '#129449' : '#d62f39'} stroke="white" strokeWidth={3}/> : null;
      })}
    </Svg>
    <Text style={{position:'absolute', top:'25%', left:16, paddingHorizontal:5, borderRadius:5, color:'#174879', backgroundColor:'white'}}>
      Demo route and fare
    </Text>
  </View>;
});
DemoMap.displayName = 'DemoMap';
export default DemoMap;
