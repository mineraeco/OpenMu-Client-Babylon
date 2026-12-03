/** Russian text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "Не удалось добраться до игрока {name}. Проверьте, в сети ли он и можете ли вы переместиться на его карту.",
  'party.joined': 'Вы вступили в группу.',
} satisfies Partial<Record<keyof typeof en, string>>;
