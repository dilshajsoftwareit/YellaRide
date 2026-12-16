import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../hooks/useTheme';
import { brand } from '../theme';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

export function DriverPortrait({ size = 48 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Circle cx={40} cy={40} r={40} fill={brand.yellow} />
      <G stroke="#111111" strokeWidth={1.5} strokeLinejoin="round">
        <Path d="M12 80L15 65Q19 55 32 54H49Q64 58 67 69L70 80Z" fill={brand.yellow} />
        <Path d="M32 49V58L40 67L49 57V47" fill={brand.paper} />
        <Path
          d="M23 25Q24 9 41 10Q58 10 59 27L55 45Q52 55 40 55Q29 52 26 42L22 32Z"
          fill={brand.paper}
        />
        <Path
          d="M23 33Q15 19 27 10Q38 2 49 10L62 9Q65 23 56 27L52 19Q43 25 32 19L28 34Z"
          fill={brand.ink}
        />
        <Path d="M34 31H39M48 31H52M44 33L46 40L42 41M35 46Q43 51 50 45" fill="none" />
        <Circle cx={37} cy={35} r={1} fill="#111111" />
        <Circle cx={50} cy={35} r={1} fill="#111111" />
        <Path d="M29 57L40 67L33 71L23 60M50 57L40 67L47 71L56 61M40 67V80" fill={brand.paper} />
      </G>
    </Svg>
  );
}


/** Deterministic pseudo-random so the skyline never flickers between renders. */
function seeded(seed: number) {
  let t = seed;
  return () => {
    t = (t * 9301 + 49297) % 233280;
    return t / 233280;
  };
}

type Tower = { x: number; w: number; h: number };
const BACK_TOWERS: Tower[] = [
  { x: 4, w: 30, h: 96 },
  { x: 40, w: 22, h: 128 },
  { x: 70, w: 34, h: 84 },
  { x: 112, w: 26, h: 142 },
  { x: 146, w: 30, h: 104 },
  { x: 184, w: 24, h: 120 },
  { x: 216, w: 34, h: 90 },
  { x: 258, w: 26, h: 136 },
  { x: 292, w: 30, h: 100 },
  { x: 326, w: 32, h: 116 },
];
const FRONT_TOWERS: Tower[] = [
  { x: -6, w: 40, h: 62 },
  { x: 52, w: 32, h: 78 },
  { x: 96, w: 28, h: 54 },
  { x: 268, w: 36, h: 70 },
  { x: 312, w: 50, h: 58 },
];

/** Premium night-city scene: navy sky, gold moon, glowing route and a sleek car. Pure vector. */
export function ReferenceArtwork({
  variant = 'driver',
  height = 220,
}: {
  variant?: 'driver' | 'taxi' | 'request' | 'safety' | 'earnings';
  height?: number;
  /** Kept for call-site compatibility: the scene is always presented as a framed panel. */
  framed?: boolean;
}) {
  const { colors } = useTheme();
  const id = `art-${variant}`;
  const rand = seeded(variant.length * 97 + 13);
  const windows: { x: number; y: number; o: number }[] = [];
  BACK_TOWERS.forEach((t) => {
    const top = 190 - t.h;
    for (let wy = top + 8; wy < 184; wy += 9) {
      for (let wx = t.x + 5; wx < t.x + t.w - 4; wx += 7) {
        if (rand() > 0.62) windows.push({ x: wx, y: wy, o: 0.35 + rand() * 0.55 });
      }
    }
  });
  const label =
    variant === 'safety'
      ? 'Driver safety illustration'
      : variant === 'earnings'
        ? 'Driver earnings illustration'
        : variant === 'request'
          ? 'Driver reviewing a ride request'
          : 'Driver car on a lit city road';

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={{
        width: '100%',
        height,
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.inkBorder,
        backgroundColor: colors.inkEnd,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 360 240" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <SvgLinearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1B3554" />
            <Stop offset="0.55" stopColor="#2C537B" />
            <Stop offset="1" stopColor="#3F6E9E" />
          </SvgLinearGradient>
          <RadialGradient id={`${id}-glow`} cx="0.76" cy="0.66" rx="0.55" ry="0.5">
            <Stop offset="0" stopColor="#B0D4EC" stopOpacity="0.45" />
            <Stop offset="1" stopColor="#B0D4EC" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`${id}-moon`} cx="0.5" cy="0.5" rx="0.5" ry="0.5">
            <Stop offset="0" stopColor="#F1F7FC" />
            <Stop offset="1" stopColor="#B0D4EC" />
          </RadialGradient>
          <SvgLinearGradient id={`${id}-road`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1F3B5C" />
            <Stop offset="1" stopColor="#162A42" />
          </SvgLinearGradient>
          <SvgLinearGradient id={`${id}-route`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#6C8FB2" />
            <Stop offset="1" stopColor="#B0D4EC" />
          </SvgLinearGradient>
          <SvgLinearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F1F7FC" />
            <Stop offset="0.5" stopColor="#B0D4EC" />
            <Stop offset="1" stopColor="#3F6E9E" />
          </SvgLinearGradient>
          <SvgLinearGradient id={`${id}-beam`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#DCE9F5" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#DCE9F5" stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>

        <Rect x="0" y="0" width="360" height="240" fill={`url(#${id}-sky)`} />
        <Rect x="0" y="0" width="360" height="240" fill={`url(#${id}-glow)`} />

        <G fill="#F1F7FC">
          {[
            [24, 22, 1.2, 0.8],
            [70, 44, 0.9, 0.6],
            [118, 16, 1.1, 0.7],
            [170, 38, 0.8, 0.5],
            [214, 20, 1.2, 0.8],
            [322, 30, 1, 0.6],
            [340, 66, 0.8, 0.5],
          ].map(([cx, cy, r, o]) => (
            <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} opacity={o} />
          ))}
        </G>

        <Circle cx="276" cy="62" r="34" fill="#B0D4EC" opacity={0.14} />
        <Circle cx="276" cy="62" r="23" fill={`url(#${id}-moon)`} />

        <G>
          {BACK_TOWERS.map((t) => (
            <Rect key={`b${t.x}`} x={t.x} y={190 - t.h} width={t.w} height={t.h} fill="#234263" />
          ))}
          {windows.map((w, i) => (
            <Rect key={`w${i}`} x={w.x} y={w.y} width="3" height="4" fill="#B0D4EC" opacity={w.o} />
          ))}
          {FRONT_TOWERS.map((t) => (
            <Rect key={`f${t.x}`} x={t.x} y={196 - t.h} width={t.w} height={t.h} fill="#1B3554" />
          ))}
        </G>

        <Rect x="0" y="190" width="360" height="50" fill={`url(#${id}-road)`} />
        <Path d="M0 190H360" stroke="#6C8FB2" strokeOpacity={0.5} strokeWidth={1} />
        <Path
          d="M10 222H44 M64 222H98 M118 222H152 M172 222H206 M226 222H260 M280 222H314 M334 222H360"
          stroke="#B0D4EC"
          strokeOpacity={0.65}
          strokeWidth={2.4}
          strokeLinecap="round"
        />

        <Path
          d="M-10 236 C70 236 110 150 190 128 S300 118 372 92"
          fill="none"
          stroke={`url(#${id}-route)`}
          strokeOpacity={0.22}
          strokeWidth={12}
          strokeLinecap="round"
        />
        <Path
          d="M-10 236 C70 236 110 150 190 128 S300 118 372 92"
          fill="none"
          stroke={`url(#${id}-route)`}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray="1 7"
        />

        <Ellipse cx="184" cy="208" rx="96" ry="7" fill="#1B2A41" opacity={0.45} />
        <Path d="M262 184 L352 160 L352 212 L262 196 Z" fill={`url(#${id}-beam)`} />
        <Path
          d="M105 198 L105 186 Q105 178 116 176 L140 170 Q150 150 168 146 L205 144 Q225 146 238 164 L252 170 Q262 174 262 186 L262 198 Q262 202 258 202 L110 202 Q105 202 105 198 Z"
          fill={`url(#${id}-body)`}
          stroke="#F1F7FC"
          strokeOpacity={0.6}
          strokeWidth={1}
        />
        <Path
          d="M150 168 Q157 154 170 152 L200 151 Q215 153 225 167 Z"
          fill="#1B2A41"
          opacity={0.88}
        />
        <Path d="M188 152 L190 167" stroke="#B0D4EC" strokeWidth={1.4} />
        <Path
          d="M112 184 L256 184"
          stroke="#F1F7FC"
          strokeOpacity={0.6}
          strokeWidth={1}
          strokeLinecap="round"
        />
        <Rect x="248" y="178" width="12" height="6" rx="3" fill="#DCE9F5" />
        <Rect x="105" y="180" width="8" height="5" rx="2.5" fill="#F87171" />
        <Circle cx="140" cy="202" r="14" fill="#1B2A41" />
        <Circle cx="140" cy="202" r="7" fill="#B0D4EC" opacity={0.85} />
        <Circle cx="230" cy="202" r="14" fill="#1B2A41" />
        <Circle cx="230" cy="202" r="7" fill="#B0D4EC" opacity={0.85} />

        {variant === 'earnings' ? (
          <G>
            <Rect x="22" y="40" width="108" height="64" rx="16" fill="#F1F7FC" opacity={0.14} />
            <Rect
              x="22"
              y="40"
              width="108"
              height="64"
              rx="16"
              fill="none"
              stroke="#B0D4EC"
              strokeOpacity={0.7}
            />
            <Circle cx="54" cy="72" r="18" fill="#B0D4EC" />
            <Circle cx="54" cy="72" r="13" fill="none" stroke="#2E557D" strokeOpacity={0.5} />
            <SvgText x="54" y="80" fontSize="21" fontWeight="bold" textAnchor="middle" fill="#1B2A41">
              ₹
            </SvgText>
            <Path
              d="M80 88 L92 76 L102 82 L118 58 M108 58 H118 V68"
              fill="none"
              stroke="#4ADE80"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        ) : null}
        {variant === 'safety' ? (
          <G>
            <Path
              d="M70 36 L104 48 V76 Q104 100 70 116 Q36 100 36 76 V48 Z"
              fill="#3F6E9E"
              opacity={0.35}
            />
            <Path
              d="M70 42 L98 52 V76 Q98 95 70 109 Q42 95 42 76 V52 Z"
              fill="#1B2A41"
              stroke="#B0D4EC"
              strokeWidth={1.6}
            />
            <Path
              d="M56 76 L67 87 L86 64"
              fill="none"
              stroke="#4ADE80"
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        ) : null}
        {variant === 'request' || variant === 'taxi' ? (
          <G>
            <Circle cx="322" cy="104" r="22" fill="#B0D4EC" opacity={0.14} />
            <Circle cx="322" cy="104" r="14" fill="#B0D4EC" opacity={0.22} />
            <Path
              d="M322 112 C312 98 308 92 308 86 A14 14 0 1 1 336 86 C336 92 332 98 322 112 Z"
              fill="#B0D4EC"
              stroke="#F1F7FC"
              strokeWidth={1.4}
            />
            <Circle cx="322" cy="86" r="5" fill="#1B2A41" />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}
