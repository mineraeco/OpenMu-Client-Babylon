/** Japanese text of the `party` window. */

import type en from './en';

export default {
  'party.online': "オンライン",
  'party.go': "移動",
  'party.goTo': "{name}のもとへ移動",
  'party.recruit': "AutoParty を開く",
  'party.guildOnly': "ギルドメンバーのみ",
  'party.openGroups': "募集中のパーティー",
  'party.noOpenGroups': "このチャンネルに募集中のパーティーはありません。",
  'party.transfer': "{name} にリーダーを引き継ぎますか？",
  'party.unavailable': "パーティーの状態が変わったか、この操作はできません。",
  'party.title': 'パーティー',
  'party.leader': 'パーティーリーダー',
  'party.leave': 'パーティーを抜ける',
  'party.kick': '{name} を追放',
  'party.nearby': '近くのプレイヤー',
  'party.nearbyEmpty': 'プレイヤーの隣に立つと招待できます。',
  'party.tradeWith': '{name} と取引',
  'party.notInParty': 'パーティに入っていません。',
  'party.invite': '招待',
  'party.shop': '露店',
} satisfies Partial<Record<keyof typeof en, string>>;
