import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

export type TrainingTopic = 'emergency' | 'sharing' | 'otp' | 'driving';

export function TrainingArtwork({
  topic,
  height,
}: {
  topic: Exclude<TrainingTopic, 'driving'>;
  height: number;
}) {
  const ink = '#1B2A41';
  const accent = '#3F6E9E';
  const powder = '#B0D4EC';
  return (
    <Svg width="100%" height={height} viewBox="0 0 320 156" accessible={false}>
      <Rect width="320" height="156" rx="14" fill="#E4EFF9" />
      {topic === 'sharing' ? (
        <G strokeLinejoin="round" strokeLinecap="round">
          <Path
            d="M0 55L90 0M0 126L188 0M58 156L291 0M170 156L320 55M0 6L141 156M93 0L250 156M209 0L320 116"
            stroke="#F1F7FC"
            strokeWidth="9"
          />
          <Path d="M49 112L107 74L146 99L217 51L264 66" stroke={ink} strokeWidth="3" fill="none" />
          <Circle cx="49" cy="112" r="6" fill="#16A34A" stroke={ink} />
          <Path
            d="M264 67Q244 43 250 34C257 18 280 24 280 39Q280 48 264 67Z"
            fill={accent}
            stroke={ink}
            strokeWidth="2"
          />
          <Circle cx="265" cy="39" r="5" fill={ink} />
          <G transform="rotate(-32 170 82)">
            <Rect
              x="153"
              y="73"
              width="34"
              height="18"
              rx="6"
              fill={powder}
              stroke={ink}
              strokeWidth="2"
            />
            <Path d="M160 75V89M179 75V89" stroke={ink} strokeWidth="3" />
          </G>
        </G>
      ) : (
        <G stroke={ink} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
          <Rect x="81" y="17" width="71" height="122" rx="12" fill={ink} />
          <Rect x="85" y="23" width="63" height="107" rx="8" fill="#F1F7FC" />
          <Path d="M105 25H128" strokeWidth="4" />
          {topic === 'otp' ? (
            <>
              <Path d="M102 65V56A14 14 0 0 1 130 56V65" fill="none" strokeWidth="4" />
              <Rect x="96" y="63" width="40" height="29" rx="5" fill={powder} />
              <Circle cx="116" cy="75" r="3" fill={ink} />
              <Rect x="118" y="88" width="111" height="36" rx="5" fill="#F1F7FC" />
              {[137, 161, 185, 209].map((x) => (
                <Circle key={x} cx={x} cy="106" r="4" fill={ink} />
              ))}
              <Circle cx="227" cy="83" r="14" fill={accent} />
              <Path d="M220 83L225 88L234 77" fill="none" stroke="#F1F7FC" strokeWidth="3" />
            </>
          ) : (
            <>
              <Path d="M116 48L136 56V73Q136 91 116 102Q96 91 96 73V56Z" fill={powder} />
              <Path d="M116 62V78M116 85V86" strokeWidth="4" />
              <Path d="M160 76H181M175 70L181 76L175 82" fill="none" />
              <Circle cx="216" cy="76" r="28" fill={powder} />
              <Path
                d="M204 64L210 61L216 69L213 73Q216 80 222 82L226 79L233 85L230 91Q217 95 205 78Q199 69 204 64Z"
                fill={ink}
              />
            </>
          )}
        </G>
      )}
    </Svg>
  );
}
