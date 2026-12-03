/** id text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "Tidak dapat menjangkau {name}. Periksa apakah anggota itu online dan kamu bisa berpindah ke petanya.",
  'party.joined': 'Kamu bergabung dengan party.',
} satisfies Partial<Record<keyof typeof en, string>>;
