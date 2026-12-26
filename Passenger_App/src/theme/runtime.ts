import { colors } from './colors';

export function themedStyles<T>(create: () => T): () => T {
  let scheme = colors.scheme;
  let primary = colors.primary;
  let cached: T;
  return () => {
    if (cached === undefined || scheme !== colors.scheme || primary !== colors.primary) {
      scheme = colors.scheme;
      primary = colors.primary;
      cached = create();
    }
    return cached;
  };
}

