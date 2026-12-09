import type { HuntingSpot } from '@/modules/hero/hunting';

/** MekkaMU: a monster with more than one spot on the map gets "Name - A", "Name - B", ... in list order. */
export function spotLabels(spots: readonly HuntingSpot[]): string[] {
  const total = new Map<number, number>();
  for (const spot of spots) total.set(spot.monster, (total.get(spot.monster) ?? 0) + 1);
  const seen = new Map<number, number>();
  return spots.map(spot => {
    if ((total.get(spot.monster) ?? 0) < 2) return spot.name;
    const index = seen.get(spot.monster) ?? 0;
    seen.set(spot.monster, index + 1);
    return `${spot.name} - ${String.fromCharCode(65 + index)}`;
  });
}
