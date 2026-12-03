/** Vietnamese text of the `server_select` page. */

import type en from './en';

export default {
  'servers.occupancy': 'Mức tải',
  'servers.connectionLost': 'Mất kết nối tới máy chủ.',
} satisfies Partial<Record<keyof typeof en, string>>;
