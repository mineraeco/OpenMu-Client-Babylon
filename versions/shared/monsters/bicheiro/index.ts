import { defineMonster } from '@/controllers/monsters';
import { BICHEIRO } from './type';

/** Takes the bets of the Jogo do Bicho in the bar of Lorencia. An NPC of ours, on the Cherry Blossom Spirit's model. */
export default defineMonster({
  Numb: BICHEIRO,
  Name: 'Bicheiro',
  npcModel: { file: 'cherryblossom/cherry_blossom', scale: 0.65 },
});
