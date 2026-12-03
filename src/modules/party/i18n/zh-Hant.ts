/** zh-Hant text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "無法抵達{name}身邊。請確認該成員在線，且你可以移動到對方所在的地圖。",
  'party.joined': '你已加入隊伍。',
} satisfies Partial<Record<keyof typeof en, string>>;
