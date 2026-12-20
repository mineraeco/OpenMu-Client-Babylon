import { useEffect, useState } from 'react';
import { Ecs } from '@/ecs/current';

/** The hero's own summoned monster (an elf's goblin or wolf), as the HUD shows it. */
export type OwnSummon = { netId: number; name: string; type: number };

/** Polled, not per frame: the HUD only needs to know when the summon comes and goes. */
const POLL_MS = 500;

function findOwnSummon(): OwnSummon | null {
  const world = Ecs.world;
  const owner = world?.playerEntity?.objectNameInWorld;
  if (!world || !owner) return null;
  for (const e of world.with('summonedBy')) {
    if (e.summonedBy !== owner || e.objOutOfScope || e.dying || e.netId === undefined) continue;
    return { netId: e.netId, name: e.objectNameInWorld ?? '', type: e.npcType ?? 0 };
  }
  return null;
}

/** The hero's live summon, or null; re-renders only when it changes. */
export function useOwnSummon(): OwnSummon | null {
  const [summon, setSummon] = useState<OwnSummon | null>(findOwnSummon);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = findOwnSummon();
      setSummon(current =>
        current?.netId === next?.netId && current?.name === next?.name ? current : next
      );
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, []);
  return summon;
}
