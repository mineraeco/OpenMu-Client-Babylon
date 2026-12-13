import { defineMonster } from '@/controllers/monsters';
import { TOWER_KEEPER } from './type';

/** Opens the infinite tower's window. An NPC of ours, on the Illusion Temple elder's model. */
export default defineMonster({
  Numb: TOWER_KEEPER,
  Name: 'Tower Keeper',
  npcModel: { file: 'illusion', scale: 1.2 },
});
