/** uk text of `versions/shared/ui/hud/bottom_bar`. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Крамниця предметів',
  'bottomBar.characterInfo': 'Інформація про персонажа',
  'bottomBar.inventory': 'Інвентар',
  'bottomBar.friendList': 'Список друзів',
  'bottomBar.noSkill': 'Без навички (права кнопка = атака)',
  'bottomBar.emptySlot': '[{key}] порожньо',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - клік: список навичок, права кнопка: звичайна атака',
  'bottomBar.pickSkill': '[{key}] порожньо - клацніть, щоб вибрати навичку',
  'bottomBar.boundSlot': '{name} [{key}] - права кнопка, щоб змінити',
  'bottomBar.clearSlot': 'Залишити комірку [{key}] порожньою',
  'bottomBar.pet.normal': 'Звч',
  'bottomBar.pet.random': 'Вип',
  'bottomBar.pet.owner': 'Влс',
  'bottomBar.pet.target': 'Ціл',
  'bottomBar.pet.title': 'Команда ворона',
  'bottomBar.pet.current': 'Ворон у цьому режимі',
  'bottomBar.pet.needTarget': 'Спершу виберіть ціль для крука',
  'bottomBar.summon.title': 'Команда призваного',
  'bottomBar.summon.current': 'Призваний у цьому режимі',
  'bottomBar.summon.needTarget': 'Спершу виберіть ціль для призваного',
  'bottomBar.summon.normalTip': 'Звичайний: призваний лишається з вами і не атакує',
  'bottomBar.summon.randomTip': 'Випадково: атакує все поруч',
  'bottomBar.summon.ownerTip': 'Господар: атакує те, що атакуєте ви',
  'bottomBar.summon.targetTip': 'Ціль: атакує вашу поточну ціль, доки вона не загине',
  'exp.title': 'Досвід',
  'bottomBar.menu': 'Меню',
} satisfies Partial<Record<keyof typeof en, string>>;
