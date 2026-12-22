/** Russian text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "Переместить камни",
  'vault.sort': "Упорядочить хранилище",
  'vault.depositJewelsHint': 'Переместить все камни из инвентаря в хранилище',

  'vault.title': 'Хранилище',
  'vault.unlocked': 'Открыто',
  'vault.locked': 'Заперто',
  'vault.fee': 'Плата',
  'vault.deposit': 'Положить Zen',
  'vault.withdraw': 'Забрать Zen',
  'vault.pin': 'PIN хранилища',
  'vault.tab': "Сундук {tab}",
  'vault.buyTab': "Купи ещё одну вкладку сундука в магазине WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
