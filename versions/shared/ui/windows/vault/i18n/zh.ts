/** Chinese text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "转移宝石",
  'vault.sort': "整理仓库",
  'vault.depositJewelsHint': '把背包里的所有宝石放入仓库',

  'vault.title': '仓库',
  'vault.unlocked': '已解锁',
  'vault.locked': '已锁定',
  'vault.fee': '费用',
  'vault.deposit': '存入金币',
  'vault.withdraw': '取出金币',
  'vault.pin': '仓库密码',
  'vault.tab': "仓库 {tab}",
  'vault.buyTab': "在WCoin商店再买一个仓库标签",
} satisfies Partial<Record<keyof typeof en, string>>;
