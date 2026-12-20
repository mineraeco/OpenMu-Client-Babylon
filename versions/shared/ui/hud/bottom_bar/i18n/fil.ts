/** fil text of `versions/shared/ui/hud/bottom_bar`. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Item Shop',
  'bottomBar.characterInfo': 'Impormasyon ng Karakter',
  'bottomBar.inventory': 'Imbentaryo',
  'bottomBar.friendList': 'Listahan ng Kaibigan',
  'bottomBar.menu': 'Menu',
  'bottomBar.noSkill': 'Walang skill (right click = atake)',
  'bottomBar.emptySlot': '[{key}] bakante',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - click: listahan ng skill, right click: karaniwang atake',
  'bottomBar.pickSkill': '[{key}] bakante - i-click para pumili ng skill',
  'bottomBar.boundSlot': '{name} [{key}] - right click para palitan',
  'bottomBar.clearSlot': 'Iwanang bakante ang slot [{key}]',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Rnd',
  'bottomBar.pet.owner': 'Amo',
  'bottomBar.pet.target': 'Trg',
  'bottomBar.pet.title': 'Utos sa uwak',
  'bottomBar.pet.current': 'Nasa mode na ito ang uwak',
  'bottomBar.pet.needTarget': 'Pumili muna ng target para sa uwak',
  'bottomBar.summon.title': 'Utos sa ipinatawag',
  'bottomBar.summon.current': 'Nasa mode na ito ang ipinatawag',
  'bottomBar.summon.needTarget': 'Pumili muna ng target para sa ipinatawag',
  'bottomBar.summon.normalTip': 'Normal: kasama mo ang ipinatawag at hindi umaatake',
  'bottomBar.summon.randomTip': 'Random: inaatake ang anumang malapit',
  'bottomBar.summon.ownerTip': 'May-ari: inaatake ang inaatake mo',
  'bottomBar.summon.targetTip': 'Target: inaatake ang kasalukuyan mong target hanggang mamatay',
  'exp.title': 'EXP',
} satisfies Partial<Record<keyof typeof en, string>>;
