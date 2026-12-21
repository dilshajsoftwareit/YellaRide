export function shouldStartHorizontalSwipe(dx: number, dy: number): boolean {
  return Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5;
}

export function shouldDismissSwipe(dx: number, dy: number, vx: number): boolean {
  return shouldStartHorizontalSwipe(dx, dy) &&
    (Math.abs(dx) >= 90 || (Math.abs(dx) >= 35 && Math.abs(vx) >= 0.8 && Math.sign(dx) === Math.sign(vx)));
}
