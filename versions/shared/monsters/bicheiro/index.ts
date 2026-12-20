import { defineMonster } from '@/controllers/monsters';
import { BICHEIRO } from './type';

/** Takes the bets of the Jogo do Bicho in the bar of Lorencia. An NPC of ours, on the Seed Researcher's sitting model. */
export default defineMonster({
  Numb: BICHEIRO,
  Name: 'Bicheiro',
  npcModel: { file: 'seedgoblin', scale: 0.9, idle: { base: 0, stay: [2, 3], others: [1, 1], backFrom: [1] } },
});
