import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

const paints: Record<string, string> = {
  white: '#F8FAFC',
  black: '#283448',
  blue: '#377BDB',
  red: '#E84643',
  silver: '#BCC9D9',
  grey: '#8796A9',
  gray: '#8796A9',
  green: '#25A875',
  yellow: '#FFC544',
  orange: '#FF8539',
  brown: '#986449',
  gold: '#E6B864',
  purple: '#9665CC',
  pink: '#FC94BC',
  maroon: '#A42A49',
};

export function vehiclePaint(colour: string) {
  return paints[colour.trim().toLowerCase()];
}

export function VehicleIllustration({ kind, colour }: { kind: string; colour: string }) {
  const paint = vehiclePaint(colour) ?? '#C0DBFF';
  const bike = kind === 'bike';
  const auto = kind === 'auto';
  const wheels = bike ? [94, 226] : auto ? [96, 218] : [76, 244];
  return (
    <Svg width="100%" height={162} viewBox="0 0 320 162" accessible={false}>
      <Circle cx={232} cy={49} r={32} fill="#FFE09A" />
      <Path
        fill="#CCDEF5"
        d="M0 119V83H20V55H40V72H56V39H74V90H94V66H119V91H200V72H226V88H248V61H268V35H286V80H302V58H320V119Z"
      />
      <Path d="M0 119H320" stroke="#9FBADA" strokeWidth={2} />
      <Ellipse cx={160} cy={138} rx={bike ? 107 : 140} ry={7} fill="#A9C1DB" />
      <G stroke="#142E50" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        {bike ? (
          <>
            <Path d="M94 112L142 106L175 75L114 71Z" fill="#546984" />
            <Path d="M226 112L198 49L179 38H166" fill="none" strokeWidth={6} />
            <Path d="M73 62L139 69Q166 43 192 66L179 90L148 97L120 81L77 73Z" fill={paint} />
            <Path d="M76 60L138 65L145 72L89 69Z" fill="#233A58" />
            <Path d="M191 56L209 52L217 68L199 69Z" fill="#FFC743" />
            <Path d="M116 106L163 114L183 86" fill="none" strokeWidth={8} />
          </>
        ) : auto ? (
          <>
            <Path d="M65 113V54Q65 30 87 30H175Q197 30 205 52L220 95L205 116Z" fill={paint} />
            <Path d="M65 82V48Q65 30 87 30H176Q193 30 200 45H145V82Z" fill="#263D59" />
            <Path d="M153 46H193L206 82H153ZM79 48H131V74H79Z" fill="#A7DAF5" />
            <Path d="M152 83V111H193V83Z" fill="#253B56" />
            <Path d="M201 95Q219 79 239 97L242 107H202Z" fill="#FFCB44" />
          </>
        ) : (
          <>
            <Path
              d="M25 109L28 79L67 71L107 43Q117 37 140 37H178Q194 37 209 51L237 74L279 82Q296 86 296 108L288 118H31Z"
              fill={paint}
            />
            <Path
              d="M83 73L113 49Q122 44 138 44H148V73ZM158 44H179Q190 44 199 53L223 73H158Z"
              fill="#78B4DE"
            />
            <Path d="M151 78V110M210 78L207 109H105" fill="none" opacity={0.45} strokeWidth={1.5} />
            <Path d="M129 83H139M166 83H176" />
            <Path d="M268 86L289 89L293 98H277Z" fill="#FFE28D" />
            <Path d="M29 84H47L42 94H28Z" fill="#FB615B" />
          </>
        )}
        {wheels.map((x) => (
          <G key={x}>
            <Circle cx={x} cy={bike ? 112 : 117} r={bike ? 26 : 21} fill="#1C304A" />
            <Circle cx={x} cy={bike ? 112 : 117} r={bike ? 17 : 13} fill="#D8E7F5" />
            <Circle cx={x} cy={bike ? 112 : 117} r={5} fill="#738BA6" />
          </G>
        ))}
        {bike && <Path d="M226 112L202 60M94 112L142 106" stroke="#526C8A" strokeWidth={5} />}
      </G>
      <Rect x={132} y={151} width={56} height={3} rx={1.5} fill="white" />
    </Svg>
  );
}
