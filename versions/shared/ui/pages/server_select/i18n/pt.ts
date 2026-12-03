/** Portuguese text of the `server_select` page. */

import type en from './en';

export default {
  'servers.occupancy': 'Ocupação',
  'servers.connectionLost': 'A conexão com o servidor foi perdida.',
} satisfies Partial<Record<keyof typeof en, string>>;
