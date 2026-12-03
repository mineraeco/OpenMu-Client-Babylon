/** French text of the `server_select` page. */

import type en from './en';

export default {
  'servers.occupancy': 'Occupation',
  'servers.connectionLost': 'La connexion au serveur a été perdue.',
} satisfies Partial<Record<keyof typeof en, string>>;
