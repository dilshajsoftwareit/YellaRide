import React from 'react';

import { GlassSurface } from './glass/GlassSurface';

type Props = Omit<React.ComponentProps<typeof GlassSurface>, 'variant'> & {
  tinted?: boolean;
  hero?: boolean;
  /** Deep-navy prestige surface with gold hairline, for the one hero element per screen. */
  ink?: boolean;
};

/** Standard content card: frosted glass card, inner tile, hero glass, or navy prestige surface. */
export function Card({ tinted, hero, ink, ...props }: Props) {
  return (
    <GlassSurface
      {...props}
      variant={ink ? 'ink' : hero ? 'hero' : tinted ? 'tile' : 'frosted'}
    />
  );
}
