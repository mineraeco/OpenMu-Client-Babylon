/** Italian text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Negozio',
  'bottomBar.characterInfo': 'Informazioni del personaggio',
  'bottomBar.inventory': 'Inventario',
  'bottomBar.friendList': 'Lista amici',
  'bottomBar.menu': 'Menu',
  'bottomBar.noSkill': 'Nessuna abilità (clic destro = attacco)',
  'bottomBar.emptySlot': '[{key}] vuoto',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint':
    ' - clic: lista abilità, clic destro: attacco semplice',
  'bottomBar.pickSkill': '[{key}] vuoto - clicca per scegliere un’abilità',
  'bottomBar.boundSlot': '{name} [{key}] - clic destro per cambiare',
  'bottomBar.clearSlot': 'Lascia vuoto lo slot [{key}]',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Cas',
  'bottomBar.pet.owner': 'Pad',
  'bottomBar.pet.target': 'Ber',
  'bottomBar.pet.title': 'Comando del corvo',
  'bottomBar.pet.current': 'Il corvo è in questa modalità',
  'bottomBar.pet.needTarget': 'Scegli prima un bersaglio per il corvo',
  'bottomBar.summon.title': 'Comando dell\'evocazione',
  'bottomBar.summon.current': 'L\'evocazione è in questa modalità',
  'bottomBar.summon.needTarget': 'Scegli prima un bersaglio per l\'evocazione',
  'bottomBar.summon.normalTip': 'Normale: l\'evocazione resta con te e non attacca',
  'bottomBar.summon.randomTip': 'Casuale: attacca ciò che è vicino',
  'bottomBar.summon.ownerTip': 'Padrone: attacca ciò che attacchi tu',
  'bottomBar.summon.targetTip': 'Bersaglio: attacca il tuo bersaglio attuale finché non muore',
  'exp.title': 'Esperienza',
} satisfies Partial<Record<keyof typeof en, string>>;
