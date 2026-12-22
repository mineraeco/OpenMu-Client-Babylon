/** Bulgarian text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "Премести камъните",
  'vault.sort': "Подреди сандъка",
  'vault.depositJewelsHint': 'Премести всички камъни от инвентара в склада',

  'vault.title': 'Трезор',
  'vault.unlocked': 'Отключен',
  'vault.locked': 'Заключен',
  'vault.fee': 'Такса',
  'vault.deposit': 'Внеси Zen',
  'vault.withdraw': 'Изтегли Zen',
  'vault.pin': 'ПИН на трезора',
  'vault.tab': "Сандък {tab}",
  'vault.buyTab': "Купи още един раздел на сандъка в магазина за WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
