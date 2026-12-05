import React from 'react';

import { GlassSurface } from './glass/GlassSurface';

type Props = Omit<React.ComponentProps<typeof GlassSurface>, 'variant'> & {
  tinted?: boolean;
  hero?: boolean;
};

/** Standard content card: Drivio frosted glass card, inner tile, or hero glass surface. */
export function Card({ tinted, hero, ...props }: Props) {
  return <GlassSurface {...props} variant={hero ? 'hero' : tinted ? 'tile' : 'frosted'} />;
}
