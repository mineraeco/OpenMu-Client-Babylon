/** Russian text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Магазин',
  'bottomBar.characterInfo': 'Сведения о персонаже',
  'bottomBar.inventory': 'Инвентарь',
  'bottomBar.friendList': 'Список друзей',
  'bottomBar.menu': 'Меню',
  'bottomBar.noSkill': 'Нет умения (правый клик - атака)',
  'bottomBar.emptySlot': '[{key}] пусто',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint':
    ' - клик: список умений, правый клик: обычная атака',
  'bottomBar.pickSkill': '[{key}] пусто - нажмите, чтобы выбрать умение',
  'bottomBar.boundSlot': '{name} [{key}] - правый клик, чтобы сменить',
  'bottomBar.clearSlot': 'Оставить ячейку [{key}] пустой',
  'bottomBar.pet.normal': 'Обч',
  'bottomBar.pet.random': 'Слч',
  'bottomBar.pet.owner': 'Хзн',
  'bottomBar.pet.target': 'Цль',
  'bottomBar.pet.title': 'Команда ворона',
  'bottomBar.pet.current': 'Ворон в этом режиме',
  'bottomBar.pet.needTarget': 'Сначала выберите цель для ворона',
  'bottomBar.summon.title': 'Команда призыва',
  'bottomBar.summon.current': 'Призванный в этом режиме',
  'bottomBar.summon.needTarget': 'Сначала выберите цель для призванного',
  'bottomBar.summon.normalTip': 'Обычный: призванный остаётся с вами и не атакует',
  'bottomBar.summon.randomTip': 'Случайно: атакует всё рядом',
  'bottomBar.summon.ownerTip': 'Хозяин: атакует то, что атакуете вы',
  'bottomBar.summon.targetTip': 'Цель: атакует вашу текущую цель, пока она не умрёт',
  'exp.title': 'Опыт',
} satisfies Partial<Record<keyof typeof en, string>>;
