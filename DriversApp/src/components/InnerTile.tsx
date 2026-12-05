import React from 'react';

import { GlassSurface } from './glass/GlassSurface';

type Props = Omit<React.ComponentProps<typeof GlassSurface>, 'variant'>;

/** Compact frosted inner tile matching Drivio secondary containers (radius 18). */
export function InnerTile(props: Props) {
  return <GlassSurface variant="tile" padding={14} {...props} />;
}
