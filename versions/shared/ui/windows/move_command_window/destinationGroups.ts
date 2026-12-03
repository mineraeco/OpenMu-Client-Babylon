type Destination = { entry: { gate: number; name: string } };

/** Preserve MoveReq's regional order and identify floors by their exit gate's world. */
export function groupDestinations<T extends Destination>(rows: readonly T[], gates: readonly { map: number }[]): T[][] {
  const groups: T[][] = [];
  const byWorld = new Map<number, T[]>();
  const byName = new Map<string, T[]>();
  for (const row of rows) {
    const world = gates[row.entry.gate]?.map;
    const name = row.entry.name.trim().replace(/\s*\d+$/, '').trimEnd();
    let group = (world === undefined ? undefined : byWorld.get(world)) ?? byName.get(name);
    if (!group) {
      group = [];
      groups.push(group);
    }
    group.push(row);
    if (world !== undefined) byWorld.set(world, group);
    byName.set(name, group);
  }
  return groups;
}
