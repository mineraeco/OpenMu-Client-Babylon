/** Polish text of the `server_select` page. */

import type en from './en';

export default {
  'servers.occupancy': 'Obłożenie',
  'servers.connectionLost': 'Utracono połączenie z serwerem.',
} satisfies Partial<Record<keyof typeof en, string>>;
