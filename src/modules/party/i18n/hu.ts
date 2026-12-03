/** hu text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "{name} nem érhető el. Ellenőrizd, hogy online van-e, és hogy át tudsz-e menni a térképére.",
  'party.joined': 'Csatlakoztál a csapathoz.',
} satisfies Partial<Record<keyof typeof en, string>>;
