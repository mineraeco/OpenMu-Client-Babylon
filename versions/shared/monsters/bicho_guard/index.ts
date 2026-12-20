import { defineMonster } from '@/controllers/monsters';
import { BICHO_GUARD } from './type';

/** One of the two guards beside the Bicheiro in the bar of Lorencia. Scenery of ours, on Blood Castle's King Orc. */
export default defineMonster({
  Numb: BICHO_GUARD,
  Name: 'King Orc',
  model: { type: 47, scale: 1.1 },
});
