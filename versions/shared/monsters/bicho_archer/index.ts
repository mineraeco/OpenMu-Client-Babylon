import { defineMonster } from '@/controllers/monsters';
import { BICHO_ARCHER } from '../bicho_guard/type';

/** One of the two guards beside the Bicheiro in the bar of Lorencia. Scenery of ours, on Blood Castle's Orc Archer. */
export default defineMonster({
  Numb: BICHO_ARCHER,
  Name: 'Orc Archer',
  model: { type: 46, scale: 1.1 },
});
