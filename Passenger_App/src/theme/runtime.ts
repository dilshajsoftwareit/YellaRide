import { colors } from './colors';

export function themedStyles<T>(create: () => T): () => T {
  let scheme = colors.scheme;
  let cached: T;
  return () => {
    if (cached === undefined || scheme !== colors.scheme) {
      scheme = colors.scheme;
      cached = create();
    }
    return cached;
  };
}

