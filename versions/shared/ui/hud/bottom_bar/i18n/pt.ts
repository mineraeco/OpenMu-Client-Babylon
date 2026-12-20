/** Portuguese text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Loja',
  'bottomBar.characterInfo': 'Informações do personagem',
  'bottomBar.inventory': 'Inventário',
  'bottomBar.friendList': 'Lista de amigos',
  'bottomBar.menu': 'Menu',
  'bottomBar.noSkill': 'Sem habilidade (clique direito = ataque)',
  'bottomBar.emptySlot': '[{key}] vazio',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint':
    ' - clique: lista de habilidades, clique direito: ataque comum',
  'bottomBar.pickSkill': '[{key}] vazio - clique para escolher uma habilidade',
  'bottomBar.boundSlot': '{name} [{key}] - clique direito para trocar',
  'bottomBar.clearSlot': 'Deixar o espaço [{key}] vazio',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Ale',
  'bottomBar.pet.owner': 'Don',
  'bottomBar.pet.target': 'Alv',
  'bottomBar.pet.title': 'Comando do corvo',
  'bottomBar.pet.current': 'O corvo está neste modo',
  'bottomBar.pet.needTarget': 'Escolha antes um alvo para o corvo',
  'bottomBar.summon.title': 'Comando da invocação',
  'bottomBar.summon.current': 'A invocação está neste modo',
  'bottomBar.summon.needTarget': 'Escolha antes um alvo para a invocação',
  'bottomBar.summon.normalTip': 'Normal: a invocação fica com você e não ataca',
  'bottomBar.summon.randomTip': 'Aleatório: ataca o que estiver por perto',
  'bottomBar.summon.ownerTip': 'Dono: ataca o que você atacar',
  'bottomBar.summon.targetTip': 'Alvo: ataca seu alvo atual até ele morrer',
  'exp.title': 'Experiência',
} satisfies Partial<Record<keyof typeof en, string>>;
