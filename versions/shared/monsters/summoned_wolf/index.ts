import { defineMonster } from '@/controllers/monsters';
import wolf from '../splinter_wolf';
import { SUMMONED_SPLINTER_WOLF } from './type';

/**
 * Ours (MekkaMU, `mekkamu-summons.sql`): the Splinter Wolf of Kanturu which the elf's Orb of Summoning +7 brings,
 * drawn blue. The Splinter Wolves of Kanturu stay type 351.
 */
export default defineMonster({
  ...wolf,
  Numb: SUMMONED_SPLINTER_WOLF,
  bodyLight: [0.25, 0.5, 1.4],
});
