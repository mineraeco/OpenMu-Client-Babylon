import { defineMonster } from '@/controllers/monsters';
import goblin from '../goblin';
import { SUMMONED_GOBLIN } from './type';

/**
 * Ours (MekkaMU, `mekkamu-summons.sql`): the Goblin the elf's Summon Goblin brings, with 1 billion health. The
 * Goblin's body drawn black. The Goblins of the maps and of the events stay type 26.
 */
export default defineMonster({
  ...goblin,
  Numb: SUMMONED_GOBLIN,
  maxHealth: 1_000_000_000,
  bodyLight: [0.06, 0.06, 0.06],
  stats: goblin.stats && { ...goblin.stats, HP: 1_000_000_000 },
});
