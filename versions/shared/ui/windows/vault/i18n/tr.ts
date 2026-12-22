/** tr text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "Mücevherleri taşı",
  'vault.sort': "Sandığı düzenle",
  'vault.depositJewelsHint': 'Envanterdeki tüm mücevherleri depoya taşı',
  'vault.title': 'Depo',
  'vault.unlocked': 'Kilidi açık',
  'vault.locked': 'Kilitli',
  'vault.fee': 'Ücret',
  'vault.deposit': 'Zen yatır',
  'vault.withdraw': 'Zen çek',
  'vault.pin': 'Depo şifresi',
  'vault.tab': "Sandık {tab}",
  'vault.buyTab': "WCoin mağazasından bir sandık sekmesi daha al",
} satisfies Partial<Record<keyof typeof en, string>>;
