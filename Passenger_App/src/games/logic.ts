export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export function shuffle<T>(values: T[]) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const solution = '1234341221434321';
export const clues = '1030041201404020';
