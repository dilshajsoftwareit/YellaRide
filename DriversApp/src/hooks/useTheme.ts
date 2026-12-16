import { useMemo } from 'react';

import { useAppStore } from '../store/useAppStore';
import { getColors, getElevation, layout, motion, radii, spacing, typography } from '../theme';

export function useTheme() {
  const themeMode = useAppStore((s) => s.themeMode);

  return useMemo(() => {
    const colors = getColors(themeMode);
    return {
      mode: themeMode,
      colors,
      spacing,
      radii,
      layout,
      /** Theme-aware shadows (sm / md / lg / glow). Same keys as before plus `glow`. */
      elevation: getElevation(colors),
      typography,
      motion,
    };
  }, [themeMode]);
}
