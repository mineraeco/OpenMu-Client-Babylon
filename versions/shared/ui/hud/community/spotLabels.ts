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

/** The spot's key for the favorites: map, x and y, as the server matches a spot. */
export const spotKey = (spot: Pick<HuntingSpot, 'map' | 'x' | 'y'>) => `${spot.map}/${spot.x}/${spot.y}`;

/** Every spot's label by its key, lettered within its own map. */
export function spotLabelsByKey(spots: readonly HuntingSpot[]): Map<string, string> {
  const labels = new Map<string, string>();
  for (const map of new Set(spots.map(spot => spot.map))) {
    const onMap = spots.filter(spot => spot.map === map);
    spotLabels(onMap).forEach((label, i) => labels.set(spotKey(onMap[i]), label));
  }
  return labels;
}

/**
 * The names players know from the Move window. The server's map names are the data names
 * ("Kanturu_III" for Kanturu Relics, "LaCleon" for Raklion).
 */
const MAP_NAMES: Readonly<Record<number, string>> = {
  0: 'Lorencia', 1: 'Dungeon', 2: 'Devias', 3: 'Noria', 4: 'Lost Tower', 6: 'Arena', 7: 'Atlans', 8: 'Tarkan',
  10: 'Icarus', 30: 'Valley of Loren', 33: 'Aida', 34: 'Crywolf', 37: 'Kanturu Ruins', 38: 'Kanturu Relics',
  39: 'Refinery Tower', 41: 'Barracks of Balgass', 42: 'Balgass Refuge', 51: 'Elveland', 56: 'Swamp of Peace',
  57: 'Raklion', 58: 'Raklion Hatchery', 62: 'Santa Village', 63: 'Vulcanus', 79: 'Loren Market', 80: 'Karutan 1', 81: 'Karutan 2',
};

/** The map's name for the Spots menu, else the server's name, else its number. */
export function spotMapName(map: number, serverName?: string): string {
  return MAP_NAMES[map] ?? serverName ?? `Map ${map}`;
}
