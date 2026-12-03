/** Japanese text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "{name}のもとへ移動できません。メンバーがオンラインか、そのマップに移動できるかを確認してください。",
  'party.joined': 'パーティに参加しました。',
} satisfies Partial<Record<keyof typeof en, string>>;
