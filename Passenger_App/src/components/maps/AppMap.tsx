// Free native map for Android (MapLibre + OpenStreetMap tiles). No Google Maps key needed.
// Drop-in replacement for the parts of react-native-maps that YellaRide uses:
// MapView (animateToRegion, fitToCoordinates, getCamera, onRegionChangeComplete, onMapReady),
// Marker (with onPress), Polyline (with dashes), Circle, map tap (onPress).
import {
  forwardRef,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
 NativeSyntheticEvent } from 'react-native';
import {
  Camera,
  GeoJSONSource,
  Layer,
  LogManager,
  Map as MapLibreMap,
  TransformRequestManager,
  UserLocation,
  ViewAnnotation,
  type CameraRef,
  type MapRef,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';

import type { Feature, LineString, Polygon } from 'geojson';
import { handleTileLog } from './tileLog';

// Register once for the shared native client, before any map starts loading.
TransformRequestManager.addHeader({
  id: 'yellaride-osm-user-agent',
  match: /^https:\/\/tile\.openstreetmap\.org\//,
  name: 'User-Agent',
  value: 'YellaRidePassenger (com.yellaride.passenger)',
});
LogManager.onLog(handleTileLog);

export type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};
type Point = { latitude: number; longitude: number };

export const PROVIDER_GOOGLE = undefined; // kept so old imports do not break

// Free OpenStreetMap raster tiles. For heavy production traffic, switch the tile URL to a
// provider with a free tier (MapTiler, Stadia Maps, etc.), see OSM tile usage policy.
const OSM_STYLE = {
  version: 8 as const,
  sources: {
    osm: {
      type: 'raster' as const,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '\u00A9 OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm', type: 'raster' as const, source: 'osm' }],
};

// MapLibre zoom 0 shows the whole world (360 degrees) in 512 dp.
function zoomFor(region: Region, widthDp: number): number {
  const z = Math.log2((360 * widthDp) / (512 * Math.max(region.longitudeDelta, 0.00001)));
  return Math.min(19, Math.max(1, z));
}

export type MapViewHandle = {
  animateToRegion: (region: Region, durationMs?: number) => void;
  fitToCoordinates: (
    points: Point[],
    options?: { edgePadding?: { top: number; right: number; bottom: number; left: number }; animated?: boolean },
  ) => void;
  getCamera: () => Promise<{ center: Point } | undefined>;
};

type MapViewProps = {
  androidView?: 'surface' | 'texture';
  style?: StyleProp<ViewStyle>;
  initialRegion: Region;
  children?: ReactNode;
  scrollEnabled?: boolean;
  zoomEnabled?: boolean;
  rotateEnabled?: boolean;
  pitchEnabled?: boolean;
  showsUserLocation?: boolean;
  mapPadding?: { top?: number; right?: number; bottom?: number; left?: number };
  onRegionChangeComplete?: (region: Region) => void;
  onMapReady?: () => void;
  onPress?: (event: { nativeEvent: { coordinate: Point } }) => void;
  accessibilityLabel?: string;
  // Accepted so existing screens compile; the free map ignores them.
  provider?: unknown;
  userInterfaceStyle?: string;
  showsMyLocationButton?: boolean;
  showsCompass?: boolean;
  showsScale?: boolean;
  showsTraffic?: boolean;
  toolbarEnabled?: boolean;
  loadingEnabled?: boolean;
};

const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(props, ref) {
  const {
    style,
    initialRegion,
    children,
    scrollEnabled = true,
    zoomEnabled = true,
    rotateEnabled = true,
    pitchEnabled = true,
    showsUserLocation = false,
    mapPadding,
    onRegionChangeComplete,
    onMapReady,
    onPress,
  } = props;
  const { width } = useWindowDimensions();
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);

  useImperativeHandle(ref, () => ({
    animateToRegion(region, durationMs = 400) {
      cameraRef.current?.easeTo({
        center: [region.longitude, region.latitude],
        zoom: zoomFor(region, width),
        duration: durationMs,
      });
    },
    fitToCoordinates(points, options) {
      if (points.length === 0) return;
      const lngs = points.map((p) => p.longitude);
      const lats = points.map((p) => p.latitude);
      cameraRef.current?.fitBounds(
        [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)],
        { padding: options?.edgePadding, duration: options?.animated === false ? 0 : 400 },
      );
    },
    async getCamera() {
      const c = await mapRef.current?.getCenter();
      return c ? { center: { latitude: c[1], longitude: c[0] } } : undefined;
    },
  }), [width]);

  const onDidChange = (event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    if (!onRegionChangeComplete) return;
    const { center, bounds } = event.nativeEvent;
    const [west, south, east, north] = bounds;
    onRegionChangeComplete({
      latitude: center[1],
      longitude: center[0],
      latitudeDelta: Math.abs(north - south),
      longitudeDelta: Math.abs(east - west),
    });
  };

  // Same shape as react-native-maps: event.nativeEvent.coordinate
  const onMapPress = (event: any) => {
    if (!onPress) return;
    const lngLat = event?.nativeEvent?.lngLat;
    if (!lngLat) return;
    onPress({ nativeEvent: { coordinate: { latitude: lngLat[1], longitude: lngLat[0] } } });
  };

  return (
    <MapLibreMap
      androidView={props.androidView}
      ref={mapRef}
      style={style}
      mapStyle={OSM_STYLE}
      dragPan={scrollEnabled}
      touchZoom={zoomEnabled}
      doubleTapZoom={zoomEnabled}
      touchRotate={rotateEnabled}
      touchPitch={pitchEnabled}
      contentInset={mapPadding}
      logo={false}
      compass={false}
      onRegionDidChange={onDidChange}
      onDidFinishLoadingMap={onMapReady}
      onPress={onMapPress}
    >
      <Camera
        ref={cameraRef}
        initialViewState={{
          center: [initialRegion.longitude, initialRegion.latitude],
          zoom: zoomFor(initialRegion, width),
        }}
      />
      {showsUserLocation ? <UserLocation /> : null}
      {children}
    </MapLibreMap>
  );
});

export default MapView;

// ---------- Marker ----------
const PIN_COLORS: Record<string, string> = { red: '#D62F39', blue: '#145ACA', green: '#129449' };

type MarkerProps = {
  coordinate: Point;
  anchor?: { x: number; y: number };
  title?: string;
  description?: string;
  pinColor?: string;
  tracksViewChanges?: boolean;
  accessibilityLabel?: string;
  onPress?: () => void;
  children?: ReactNode;
};

export function Marker({ coordinate, anchor, pinColor = 'red', accessibilityLabel, onPress, children }: MarkerProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const position = anchor && anchor.y >= 1 ? 'bottom' : anchor && anchor.y <= 0 ? 'top' : 'center';
  const content = children ? (
    <View>{children}</View>
  ) : (
    <View style={[styles.pin, { backgroundColor: PIN_COLORS[pinColor] ?? pinColor }]} />
  );
  return (
    <ViewAnnotation id={`marker-${id}`} lngLat={[coordinate.longitude, coordinate.latitude]} anchor={position}>
      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} hitSlop={10}>
          {content}
        </Pressable>
      ) : (
        content
      )}
    </ViewAnnotation>
  );
}

// ---------- Polyline ----------
type PolylineProps = {
  coordinates: Point[];
  strokeColor?: string;
  strokeWidth?: number;
  lineDashPattern?: number[];
};

export function Polyline({ coordinates, strokeColor = '#145ACA', strokeWidth = 4, lineDashPattern }: PolylineProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const data = useMemo<Feature<LineString>>(() => ({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: coordinates.map((c) => [c.longitude, c.latitude]),
    },
  }), [coordinates]);
  if (coordinates.length < 2) return null;
  return (
    <GeoJSONSource id={`line-src-${id}`} data={data}>
      <Layer
        id={`line-layer-${id}`}
        type="line"
        layout={{ 'line-cap': lineDashPattern ? 'butt' : 'round', 'line-join': 'round' }}
        paint={{
          'line-color': strokeColor,
          'line-width': strokeWidth,
          ...(lineDashPattern ? { 'line-dasharray': lineDashPattern.map((d) => d / strokeWidth) } : {}),
        }}
      />
    </GeoJSONSource>
  );
}

// ---------- Circle ----------
type CircleProps = {
  center: Point;
  radius: number; // metres
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
};

// A circle is drawn as a 64-sided polygon on the ground.
function circlePolygon(center: Point, radiusM: number): Feature<Polygon> {
  const steps = 64;
  const earth = 6378137;
  const lat = (center.latitude * Math.PI) / 180;
  const ring: number[][] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const dLat = (radiusM * Math.sin(angle)) / earth;
    const dLng = (radiusM * Math.cos(angle)) / (earth * Math.cos(lat));
    ring.push([center.longitude + (dLng * 180) / Math.PI, center.latitude + (dLat * 180) / Math.PI]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

export function Circle({
  center,
  radius,
  fillColor = 'rgba(0,87,255,0.15)',
  strokeColor = 'rgba(0,87,255,0.4)',
  strokeWidth = 1,
}: CircleProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const data = useMemo(
    () => circlePolygon(center, radius),
    [center.latitude, center.longitude, radius], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <GeoJSONSource id={`circle-src-${id}`} data={data}>
      <Layer id={`circle-fill-${id}`} type="fill" paint={{ 'fill-color': fillColor }} />
      <Layer
        id={`circle-line-${id}`}
        type="line"
        paint={{ 'line-color': strokeColor, 'line-width': strokeWidth }}
      />
    </GeoJSONSource>
  );
}

const styles = StyleSheet.create({
  pin: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: '#FFFFFF' },
});
