import React from 'react';

import { GlassSurface } from './glass/GlassSurface';

export { GlassBackdrop } from './glass/GlassBackground';

type Props = React.ComponentProps<typeof GlassSurface> & {
  strong?: boolean;
  hero?: boolean;
  ink?: boolean;
};

export function GlassCard({ strong, hero, ink, ...props }: Props) {
  return (
    <GlassSurface
      variant={ink ? 'ink' : hero ? 'hero' : strong ? 'solid' : 'frosted'}
      {...props}
    />
  );
}
