/** uk text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "Перемістити самоцвіти",
  'vault.sort': "Упорядкувати сховище",
  'vault.depositJewelsHint': 'Перемістити всі самоцвіти з інвентарю до сховища',
  'vault.title': 'Сховище',
  'vault.unlocked': 'Відімкнено',
  'vault.locked': 'Замкнено',
  'vault.fee': 'Плата',
  'vault.deposit': 'Покласти Zen',
  'vault.withdraw': 'Забрати Zen',
  'vault.pin': 'PIN сховища',
  'vault.tab': "Скриня {tab}",
  'vault.buyTab': "Купи ще одну вкладку скрині в магазині WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
