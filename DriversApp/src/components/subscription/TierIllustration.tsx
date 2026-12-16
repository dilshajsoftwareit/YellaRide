import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import { PaidSubscriptionTierId } from '../../types';

type Props = {
  tier: PaidSubscriptionTierId;
  /** Use the card's text colour so the art stays visible on light and dark gradients. */
  color: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

function starPoints(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function sparklePath(cx: number, cy: number, r: number): string {
  return `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;
}

/** Soft background rings + a few sparkles shared by every tier. */
function Backdrop({ color }: { color: string }) {
  return (
    <G>
      <Circle cx={60} cy={62} r={54} fill={color} fillOpacity={0.07} />
      <Circle cx={60} cy={62} r={54} fill="none" stroke={color} strokeOpacity={0.22} strokeWidth={1.5} strokeDasharray="3 5" />
      <Circle cx={60} cy={62} r={38} fill="none" stroke={color} strokeOpacity={0.14} strokeWidth={1.5} />
    </G>
  );
}

function Sparkles({ color, spots }: { color: string; spots: [number, number, number][] }) {
  return (
    <G>
      {spots.map(([x, y, r]) => (
        <Path key={`${x}-${y}`} d={sparklePath(x, y, r)} fill={color} fillOpacity={0.9} />
      ))}
    </G>
  );
}

/** Silver: a shield with a star. */
function SilverArt({ color }: { color: string }) {
  return (
    <G>
      <Backdrop color={color} />
      <Path
        d="M60 18 L92 30 V58 C92 80 78 96 60 106 C42 96 28 80 28 58 V30 Z"
        fill={color}
        fillOpacity={0.18}
        stroke={color}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path
        d="M60 29 L83 38 V58 C83 74 73 86 60 94 C47 86 37 74 37 58 V38 Z"
        fill="none"
        stroke={color}
        strokeOpacity={0.5}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Polygon points={starPoints(60, 60, 19, 8)} fill={color} fillOpacity={0.95} stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Sparkles color={color} spots={[[100, 26, 7], [18, 40, 5], [102, 86, 4]]} />
    </G>
  );
}

/** Gold: a crown with jewels and coins. */
function GoldArt({ color }: { color: string }) {
  return (
    <G>
      <Backdrop color={color} />
      <Path
        d="M30 84 L22 42 L44 62 L60 32 L76 62 L98 42 L90 84 Z"
        fill={color}
        fillOpacity={0.2}
        stroke={color}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Rect x={30} y={87} width={60} height={11} rx={4} fill={color} fillOpacity={0.95} />
      <Circle cx={22} cy={42} r={5} fill={color} />
      <Circle cx={60} cy={32} r={5.5} fill={color} />
      <Circle cx={98} cy={42} r={5} fill={color} />
      <Circle cx={60} cy={68} r={6} fill={color} fillOpacity={0.95} />
      <Circle cx={42} cy={74} r={3.2} fill={color} fillOpacity={0.7} />
      <Circle cx={78} cy={74} r={3.2} fill={color} fillOpacity={0.7} />
      {/* coins */}
      <Circle cx={104} cy={96} r={9} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={2} />
      <Line x1={104} y1={91} x2={104} y2={101} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={16} cy={96} r={7} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={2} />
      <Sparkles color={color} spots={[[100, 18, 7], [14, 62, 5], [78, 12, 4]]} />
    </G>
  );
}

/** Diamond: a faceted gem with shine. */
function DiamondArt({ color }: { color: string }) {
  return (
    <G>
      <Backdrop color={color} />
      <Path
        d="M36 40 H84 L102 60 L60 104 L18 60 Z"
        fill={color}
        fillOpacity={0.16}
        stroke={color}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Polygon points="36,40 48,60 60,40" fill={color} fillOpacity={0.3} />
      <Polygon points="60,40 72,60 84,40" fill={color} fillOpacity={0.3} />
      <Polygon points="18,60 48,60 60,104" fill={color} fillOpacity={0.14} />
      <Polygon points="102,60 72,60 60,104" fill={color} fillOpacity={0.26} />
      <Path
        d="M18 60 H102 M36 40 L48 60 L60 40 L72 60 L84 40 M48 60 L60 104 L72 60"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeOpacity={0.85}
      />
      <Sparkles color={color} spots={[[100, 22, 9], [20, 30, 6], [104, 92, 5], [14, 84, 4]]} />
    </G>
  );
}

export function TierIllustration({ tier, color, size = 112, style }: Props) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width: size, height: size }, style]}
    >
      <Svg width={size} height={size} viewBox="0 0 120 120">
        {tier === 'silver' ? <SilverArt color={color} /> : null}
        {tier === 'gold' ? <GoldArt color={color} /> : null}
        {tier === 'diamond' ? <DiamondArt color={color} /> : null}
      </Svg>
    </View>
  );
}

const SCENE_SPOTS: [number, number, number][] = [
  [24, 150, 7], [272, 118, 6], [40, 300, 8], [264, 262, 9], [150, 186, 5], [22, 430, 7],
  [276, 402, 8], [140, 500, 6], [270, 500, 6], [18, 222, 5], [204, 30, 5], [92, 58, 5],
  [60, 380, 5], [236, 340, 5],
];

function SceneMotif({ tier, color, x, y, s }: { tier: PaidSubscriptionTierId; color: string; x: number; y: number; s: number }) {
  if (tier === 'silver') {
    return <Polygon points={starPoints(x, y, s, s * 0.42)} fill={color} fillOpacity={0.3} />;
  }
  if (tier === 'gold') {
    return (
      <G>
        <Circle cx={x} cy={y} r={s} fill={color} fillOpacity={0.14} stroke={color} strokeOpacity={0.4} strokeWidth={1.5} />
        <Line x1={x} y1={y - s * 0.45} x2={x} y2={y + s * 0.45} stroke={color} strokeOpacity={0.4} strokeWidth={1.5} strokeLinecap="round" />
      </G>
    );
  }
  return (
    <Polygon
      points={`${x},${y - s} ${x + s * 0.8},${y} ${x},${y + s} ${x - s * 0.8},${y}`}
      fill={color}
      fillOpacity={0.18}
      stroke={color}
      strokeOpacity={0.4}
      strokeWidth={1.3}
      strokeLinejoin="round"
    />
  );
}

/** Full-card decorative scene: dashed arcs, soft glows and a scatter of tier motifs. */
export function TierScene({ tier, color }: { tier: PaidSubscriptionTierId; color: string }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Svg width="100%" height="100%" viewBox="0 0 300 520" preserveAspectRatio="xMidYMid slice">
        <G>
          <Circle cx={300} cy={0} r={120} fill={color} fillOpacity={0.05} />
          <Circle cx={300} cy={0} r={120} fill="none" stroke={color} strokeOpacity={0.22} strokeWidth={1.5} strokeDasharray="3 6" />
          <Circle cx={300} cy={0} r={175} fill="none" stroke={color} strokeOpacity={0.15} strokeWidth={1.5} />
          <Circle cx={300} cy={0} r={235} fill="none" stroke={color} strokeOpacity={0.1} strokeWidth={1.5} strokeDasharray="3 6" />
          <Circle cx={0} cy={520} r={110} fill={color} fillOpacity={0.07} />
          <Circle cx={0} cy={520} r={160} fill="none" stroke={color} strokeOpacity={0.14} strokeWidth={1.5} strokeDasharray="3 6" />
        </G>
        {SCENE_SPOTS.map(([x, y, s]) => (
          <SceneMotif key={`${x}-${y}`} tier={tier} color={color} x={x} y={y} s={s} />
        ))}
        {SCENE_SPOTS.filter((_, i) => i % 3 === 0).map(([x, y]) => (
          <Path key={`sp-${x}-${y}`} d={sparklePath(x + 14, y - 12, 4)} fill={color} fillOpacity={0.55} />
        ))}
      </Svg>
    </View>
  );
}
