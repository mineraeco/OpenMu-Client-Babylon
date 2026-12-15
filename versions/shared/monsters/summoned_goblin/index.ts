import { defineMonster } from '@/controllers/monsters';
import { cards, spotsOn } from '../_shared/bodyFx';
import goblin from '../goblin';
import { SUMMONED_GOBLIN } from './type';

/**
 * Ours (MekkaMU, `mekkamu-goblin.sql`): the Goblin the elf's Summon Goblin brings, with 1 billion health. The
 * Goblin's body drawn black, with a red glow on each eye. The Goblins of the maps and of the events stay type 26.
 */
export default defineMonster({
  ...goblin,
  Numb: SUMMONED_GOBLIN,
  maxHealth: 1_000_000_000,
  bodyLight: [0.06, 0.06, 0.06],
  // Bip01 Head (bone 6) of Monster20: the face looks down -y, the eyes sit at about 11 cm up and 5 cm to each side.
  bodyFx: [cards([1, 0.05, 0.05], [...spotsOn([6, 6], 'light', 0.35, [11, -13, 5]), ...spotsOn([6, 6], 'light', 0.35, [11, -13, -5])], { gate: { alive: true } })],
  stats: goblin.stats && { ...goblin.stats, HP: 1_000_000_000 },
});
