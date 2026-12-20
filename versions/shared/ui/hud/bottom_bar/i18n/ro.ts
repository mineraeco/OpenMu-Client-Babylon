/** Romanian text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Magazin',
  'bottomBar.characterInfo': 'Informații despre personaj',
  'bottomBar.inventory': 'Inventar',
  'bottomBar.friendList': 'Lista de prieteni',
  'bottomBar.menu': 'Meniu',
  'bottomBar.noSkill': 'Nicio abilitate (clic dreapta = atac)',
  'bottomBar.emptySlot': '[{key}] gol',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint':
    ' - clic: lista de abilități, clic dreapta: atac simplu',
  'bottomBar.pickSkill': '[{key}] gol - dă clic ca să alegi o abilitate',
  'bottomBar.boundSlot': '{name} [{key}] - clic dreapta ca să schimbi',
  'bottomBar.clearSlot': 'Lasă locul [{key}] gol',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Ale',
  'bottomBar.pet.owner': 'Stp',
  'bottomBar.pet.target': 'Țnt',
  'bottomBar.pet.title': 'Comanda corbului',
  'bottomBar.pet.current': 'Corbul este în acest mod',
  'bottomBar.pet.needTarget': 'Alege mai întâi o țintă pentru corb',
  'bottomBar.summon.title': 'Comanda invocației',
  'bottomBar.summon.current': 'Invocația este în acest mod',
  'bottomBar.summon.needTarget': 'Alege mai întâi o țintă pentru invocație',
  'bottomBar.summon.normalTip': 'Normal: invocația stă cu tine și nu atacă',
  'bottomBar.summon.randomTip': 'Aleatoriu: atacă orice e aproape',
  'bottomBar.summon.ownerTip': 'Stăpân: atacă ce ataci tu',
  'bottomBar.summon.targetTip': 'Țintă: atacă ținta ta actuală până moare',
  'exp.title': 'Experiență',
} satisfies Partial<Record<keyof typeof en, string>>;
