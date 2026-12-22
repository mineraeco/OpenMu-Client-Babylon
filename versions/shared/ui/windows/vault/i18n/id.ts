/** id text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "Pindahkan permata",
  'vault.sort': "Rapikan peti",
  'vault.depositJewelsHint': 'Pindahkan semua permata dari inventaris ke gudang',
  'vault.title': 'Gudang',
  'vault.unlocked': 'Tidak terkunci',
  'vault.locked': 'Terkunci',
  'vault.fee': 'Biaya',
  'vault.deposit': 'Simpan Zen',
  'vault.withdraw': 'Ambil Zen',
  'vault.pin': 'PIN gudang',
  'vault.tab': "Gudang {tab}",
  'vault.buyTab': "Beli satu tab gudang lagi di toko WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
