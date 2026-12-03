/** fil text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "Hindi mapuntahan si {name}. Tingnan kung online siya at maaari kang lumipat sa mapa niya.",
  'party.joined': 'Sumali ka na sa party.',
} satisfies Partial<Record<keyof typeof en, string>>;
