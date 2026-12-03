type Bounds = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>;
type Size = { width: number; height: number };

/** Start near the bag, clearing other item windows when the viewport has room. */
export function expansionPlacement(bag: Bounds, others: Bounds[], size: Size, viewport: Size) {
  const gap = 6;
  const top = Math.max(0, Math.min(bag.top, viewport.height - size.height));
  const obstacles = [bag, ...others].filter(box => box.bottom > top && box.top < top + size.height);
  const candidates = [bag, ...others].flatMap(box => [box.left - gap - size.width, box.right + gap]);
  const clamp = (x: number) => Math.max(0, Math.min(x, viewport.width - size.width));
  const overlap = (x: number) => obstacles.reduce((sum, box) =>
    sum + Math.max(0, Math.min(x + size.width, box.right) - Math.max(x, box.left)), 0);
  const left = candidates.map(clamp).reduce((best, x) => overlap(x) < overlap(best) ? x : best);
  return { left, top };
}
