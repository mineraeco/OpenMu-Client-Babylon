/** Bulgarian text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Магазин',
  'bottomBar.characterInfo': 'Данни за героя',
  'bottomBar.inventory': 'Раница',
  'bottomBar.friendList': 'Списък с приятели',
  'bottomBar.menu': 'Меню',
  'bottomBar.noSkill': 'Няма умение (десен бутон = атака)',
  'bottomBar.emptySlot': '[{key}] празно',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint':
    ' - щракване: списък с умения, десен бутон: обикновена атака',
  'bottomBar.pickSkill': '[{key}] празно - щракни, за да избереш умение',
  'bottomBar.boundSlot': '{name} [{key}] - десен бутон за смяна',
  'bottomBar.clearSlot': 'Остави мястото [{key}] празно',
  'bottomBar.pet.normal': 'Обк',
  'bottomBar.pet.random': 'Слч',
  'bottomBar.pet.owner': 'Ггд',
  'bottomBar.pet.target': 'Цел',
  'bottomBar.pet.title': 'Команда на гарвана',
  'bottomBar.pet.current': 'Гарванът е в този режим',
  'bottomBar.pet.needTarget': 'Първо избери цел за гарвана',
  'bottomBar.summon.title': 'Команда на призования',
  'bottomBar.summon.current': 'Призованият е в този режим',
  'bottomBar.summon.needTarget': 'Първо избери цел за призования',
  'bottomBar.summon.normalTip': 'Нормален: призованият остава с теб и не атакува',
  'bottomBar.summon.randomTip': 'Случаен: атакува всичко наблизо',
  'bottomBar.summon.ownerTip': 'Господар: атакува това, което атакуваш ти',
  'bottomBar.summon.targetTip': 'Цел: атакува текущата ти цел, докато умре',
  'exp.title': 'Опит',
} satisfies Partial<Record<keyof typeof en, string>>;
