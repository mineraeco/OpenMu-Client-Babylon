/** hi text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "{name} तक नहीं पहुँच सकते। जाँचें कि खिलाड़ी ऑनलाइन है और आप उसके मैप पर जा सकते हैं।",
  'party.joined': 'आप पार्टी में शामिल हो गए हैं।',
} satisfies Partial<Record<keyof typeof en, string>>;
