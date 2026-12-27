import { colors } from './colors';

export function themedStyles<T>(create: () => T): () => T {
  let scheme = colors.scheme;
  let softAccent = colors.primarySoft;
  let cached: T;
  return () => {
    if (cached === undefined || scheme !== colors.scheme || softAccent !== colors.primarySoft) {
      scheme = colors.scheme;
      softAccent = colors.primarySoft;
      cached = create();
    }
    return cached;
  };
}

