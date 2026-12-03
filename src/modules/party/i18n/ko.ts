/** Korean text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "{name}에게 갈 수 없습니다. 파티원이 접속 중인지, 해당 맵으로 이동할 수 있는지 확인하세요.",
  'party.joined': '파티에 참가했습니다.',
} satisfies Partial<Record<keyof typeof en, string>>;
