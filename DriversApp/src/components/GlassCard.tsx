import React from 'react';

import { GlassSurface } from './glass/GlassSurface';

export { GlassBackdrop } from './glass/GlassBackground';

type Props = React.ComponentProps<typeof GlassSurface> & {
  strong?: boolean;
  hero?: boolean;
};

export function GlassCard({ strong, hero, ...props }: Props) {
  return <GlassSurface variant={hero ? 'hero' : strong ? 'solid' : 'frosted'} {...props} />;
}
