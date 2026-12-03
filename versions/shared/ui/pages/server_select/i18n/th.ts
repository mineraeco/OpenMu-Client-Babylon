/** Thai text of the `server_select` page. */

import type en from './en';

export default {
  'servers.occupancy': 'ความหนาแน่น',
  'servers.connectionLost': 'การเชื่อมต่อกับเซิร์ฟเวอร์ขาดหาย',
} satisfies Partial<Record<keyof typeof en, string>>;
