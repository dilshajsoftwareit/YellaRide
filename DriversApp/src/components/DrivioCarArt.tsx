import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgGrad,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';

import { useTheme } from '../hooks/useTheme';

/** Sleek white side-profile sedan vector matching Drivio pickup & next-ride cards. */
export function SideProfileCarSvg({ width = 136, height = 56 }: { width?: number; height?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={width} height={height} viewBox="0 0 180 76">
      <Defs>
        <SvgGrad id="carBody" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.surfaceElevated} />
          <Stop offset="1" stopColor={colors.chartBar} />
        </SvgGrad>
      </Defs>
      <Ellipse cx="90" cy="66" rx="74" ry="6" fill={colors.textPrimary} opacity={0.14} />
      <Path
        d="M16 50 C16 41 24 37 36 35 L58 19 C67 13 78 12 97 12 C115 12 127 16 138 26 L154 34 C163 36 168 41 168 49 L166 56 C166 58 162 59 156 59 L26 59 C20 59 16 56 16 50 Z"
        fill="url(#carBody)"
        stroke={colors.borderStrong}
        strokeWidth={1.2}
      />
      <Path d="M61 21 L95 19 L95 34 L45 34 Z" fill={colors.textSecondary} opacity={0.75} />
      <Path d="M101 19 L126 21 L138 34 L101 34 Z" fill={colors.textSecondary} opacity={0.75} />
      <Circle cx="46" cy="58" r="12" fill={colors.textPrimary} />
      <Circle cx="46" cy="58" r="6" fill={colors.chartBar} />
      <Circle cx="138" cy="58" r="12" fill={colors.textPrimary} />
      <Circle cx="138" cy="58" r="6" fill={colors.chartBar} />
    </Svg>
  );
}

export type SeatId = 'B1' | 'B2' | 'B3' | 'R1';
export type SeatStatus = 'selected' | 'reserved' | 'available';

export interface VehicleSeatSlot {
  id: SeatId;
  label: string;
  status: SeatStatus;
  x: number;
  y: number;
}

export function getInitialSeatsForVehicle(vehicleType: 'cab' | 'auto' | 'bike' = 'cab'): VehicleSeatSlot[] {
  if (vehicleType === 'bike') {
    return [{ id: 'B1', label: 'P1', status: 'selected', x: 132, y: 46 }];
  }
  if (vehicleType === 'auto') {
    return [
      { id: 'R1', label: 'A1', status: 'reserved', x: 146, y: 26 },
      { id: 'B2', label: 'A2', status: 'available', x: 146, y: 48 },
      { id: 'B3', label: 'A3', status: 'selected', x: 146, y: 70 },
    ];
  }
  return [
    { id: 'B1', label: 'B1', status: 'selected', x: 106, y: 24 },
    { id: 'R1', label: 'B3', status: 'reserved', x: 152, y: 24 },
    { id: 'B2', label: 'B2', status: 'available', x: 106, y: 58 },
    { id: 'B3', label: 'B3', status: 'selected', x: 152, y: 58 },
  ];
}

interface TopDownCarSvgProps {
  vehicleType?: 'cab' | 'auto' | 'bike';
  seats: VehicleSeatSlot[];
  onToggleSeat?: (seatId: SeatId) => void;
}

/** Top-down white vehicle graphic (cab, auto, or bike) with interactive seat overlays. */
export function TopDownCarSvg({
  vehicleType = 'cab',
  seats,
  onToggleSeat,
}: TopDownCarSvgProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.topDownWrap}>
      <Svg width={250} height={116} viewBox="0 0 250 116">
        <Defs>
          <SvgGrad id="topCar" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.surfaceElevated} />
            <Stop offset="1" stopColor={colors.chartBar} />
          </SvgGrad>
        </Defs>
        <Ellipse cx="126" cy="60" rx="116" ry="48" fill={colors.textPrimary} opacity={0.08} />
        {vehicleType === 'bike' ? (
          <>
            <Rect
              x="52"
              y="42"
              width="148"
              height="32"
              rx="16"
              fill="url(#topCar)"
              stroke={colors.borderStrong}
              strokeWidth={1.6}
            />
            <Rect x="72" y="34" width="12" height="48" rx="6" fill={colors.textPrimary} opacity={0.75} />
            <Rect x="90" y="47" width="32" height="22" rx="8" fill={colors.chartBar} />
          </>
        ) : vehicleType === 'auto' ? (
          <>
            <Path
              d="M34 58 C34 32 54 20 88 20 L182 20 C204 20 218 32 218 58 C218 84 204 96 182 96 L88 96 C54 96 34 84 34 58 Z"
              fill="url(#topCar)"
              stroke={colors.borderStrong}
              strokeWidth={1.6}
            />
            <Path
              d="M66 32 C76 26 88 26 94 28 L94 88 C88 90 76 90 66 84 C60 76 60 40 66 32 Z"
              fill={colors.textPrimary}
              opacity={0.8}
            />
            <Rect x="96" y="46" width="22" height="24" rx="6" fill={colors.chartBar} />
          </>
        ) : (
          <>
            <Path
              d="M18 58 C18 32 34 18 68 16 L184 16 C214 16 232 28 234 58 C232 88 214 100 184 100 L68 100 C34 100 18 86 18 58 Z"
              fill="url(#topCar)"
              stroke={colors.borderStrong}
              strokeWidth={1.6}
            />
            <Rect x="74" y="9" width="12" height="7" rx="3.5" fill={colors.surfaceElevated} stroke={colors.borderStrong} strokeWidth={1} />
            <Rect x="74" y="100" width="12" height="7" rx="3.5" fill={colors.surfaceElevated} stroke={colors.borderStrong} strokeWidth={1} />
            <Path
              d="M54 30 C64 24 78 24 84 26 L84 90 C78 92 64 92 54 86 C48 76 48 40 54 30 Z"
              fill={colors.textPrimary}
              opacity={0.82}
            />
            <Path
              d="M202 28 C212 34 214 44 214 58 C214 72 212 82 202 88 L194 84 L194 32 Z"
              fill={colors.textPrimary}
              opacity={0.78}
            />
            <Rect
              x="88"
              y="22"
              width="104"
              height="72"
              rx="14"
              fill={colors.surfaceElevated}
              stroke={colors.borderStrong}
              strokeWidth={1}
            />
            <Rect x="84" y="64" width="16" height="20" rx="5" fill={colors.chartBar} />
          </>
        )}
      </Svg>

      {seats.map((seat) => {
        const bg =
          seat.status === 'reserved'
            ? colors.textMuted
            : seat.status === 'selected'
              ? colors.primary
              : colors.surfaceElevated;
        const fg = seat.status === 'available' ? colors.textPrimary : colors.onPrimary;
        const border = seat.status === 'available' ? colors.borderStrong : colors.glassBorder;
        return (
          <TouchableOpacity
            key={seat.id}
            activeOpacity={0.8}
            disabled={seat.status === 'reserved' || !onToggleSeat}
            accessibilityRole="button"
            accessibilityLabel={`Seat ${seat.label} (${seat.status})`}
            onPress={() => onToggleSeat?.(seat.id)}
            style={[
              styles.seatBtn,
              {
                left: seat.x,
                top: seat.y,
                backgroundColor: bg,
                borderColor: border,
              },
            ]}
          >
            <Text style={[styles.seatTxt, { color: fg }]}>{seat.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  topDownWrap: {
    width: 250,
    height: 116,
    alignSelf: 'center',
    position: 'relative',
  },
  seatBtn: {
    position: 'absolute',
    width: 38,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatTxt: {
    fontSize: 10.5,
    fontWeight: '700',
  },
});
