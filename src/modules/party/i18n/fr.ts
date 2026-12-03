/** French text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "Impossible de rejoindre {name}. Vérifiez que ce membre est en ligne et que vous pouvez rejoindre sa carte.",
  'party.joined': 'Vous avez rejoint le groupe.',
} satisfies Partial<Record<keyof typeof en, string>>;
