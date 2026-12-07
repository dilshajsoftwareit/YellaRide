import { useMemo } from 'react';

import { useAppStore } from '../store/useAppStore';
import { elevation, getColors, layout, radii, spacing, typography } from '../theme';

export function useTheme() {
  const themeMode = useAppStore((s) => s.themeMode);
  const colors = useMemo(() => getColors(themeMode), [themeMode]);

  return {
    mode: themeMode,
    colors,
    spacing,
    radii,
    layout,
    elevation,
    typography,
  };
}
