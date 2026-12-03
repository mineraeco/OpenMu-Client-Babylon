/** Bulgarian text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "Няма път до {name}. Провери дали играчът е онлайн и дали можеш да се преместиш на картата му.",
  'party.joined': 'Влезе в групата.',
} satisfies Partial<Record<keyof typeof en, string>>;
