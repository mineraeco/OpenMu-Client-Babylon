/** Polish text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Sklep z przedmiotami',
  'bottomBar.characterInfo': 'Informacje o postaci',
  'bottomBar.inventory': 'Ekwipunek',
  'bottomBar.friendList': 'Lista znajomych',
  'bottomBar.menu': 'Menu',
  'bottomBar.noSkill': 'Brak umiejętności (prawy klik = atak)',
  'bottomBar.emptySlot': '[{key}] puste',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - klik: lista umiejętności, prawy klik: zwykły atak',
  'bottomBar.pickSkill': '[{key}] puste - kliknij, aby wybrać umiejętność',
  'bottomBar.boundSlot': '{name} [{key}] - prawy klik, aby zmienić',
  'bottomBar.clearSlot': 'Zostaw pole [{key}] puste',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Los',
  'bottomBar.pet.owner': 'Pan',
  'bottomBar.pet.target': 'Cel',
  'bottomBar.pet.title': 'Rozkaz kruka',
  'bottomBar.pet.current': 'Kruk jest w tym trybie',
  'bottomBar.pet.needTarget': 'Najpierw wybierz cel dla kruka',
  'bottomBar.summon.title': 'Rozkaz przywołańca',
  'bottomBar.summon.current': 'Przywołaniec jest w tym trybie',
  'bottomBar.summon.needTarget': 'Najpierw wybierz cel dla przywołańca',
  'bottomBar.summon.normalTip': 'Normalny: przywołaniec zostaje przy tobie i nie atakuje',
  'bottomBar.summon.randomTip': 'Losowy: atakuje wszystko w pobliżu',
  'bottomBar.summon.ownerTip': 'Właściciel: atakuje to, co ty atakujesz',
  'bottomBar.summon.targetTip': 'Cel: atakuje twój obecny cel, aż zginie',
  'exp.title': 'Doświadczenie',
} satisfies Partial<Record<keyof typeof en, string>>;
