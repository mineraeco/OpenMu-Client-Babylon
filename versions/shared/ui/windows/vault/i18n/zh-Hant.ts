/** zh-Hant text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "移動寶石",
  'vault.sort': "整理倉庫",
  'vault.depositJewelsHint': '把背包裡的所有寶石移入倉庫',
  'vault.title': '倉庫',
  'vault.unlocked': '已解鎖',
  'vault.locked': '已鎖定',
  'vault.fee': '費用',
  'vault.deposit': '存入金幣',
  'vault.withdraw': '取出金幣',
  'vault.pin': '倉庫密碼',
  'vault.tab': "倉庫 {tab}",
  'vault.buyTab': "在WCoin商店再買一個倉庫分頁",
} satisfies Partial<Record<keyof typeof en, string>>;
