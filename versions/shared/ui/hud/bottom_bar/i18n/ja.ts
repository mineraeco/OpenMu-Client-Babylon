/** Japanese text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'アイテムショップ',
  'bottomBar.characterInfo': 'キャラクター情報',
  'bottomBar.inventory': 'インベントリ',
  'bottomBar.friendList': 'フレンドリスト',
  'bottomBar.menu': 'メニュー',
  'bottomBar.noSkill': 'スキルなし（右クリック＝通常攻撃）',
  'bottomBar.emptySlot': '[{key}] 空き',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - クリック：スキル一覧、右クリック：通常攻撃',
  'bottomBar.pickSkill': '[{key}] 空き - クリックしてスキルを選択',
  'bottomBar.boundSlot': '{name} [{key}] - 右クリックで変更',
  'bottomBar.clearSlot': 'スロット [{key}] を空にする',
  'bottomBar.pet.normal': '通常',
  'bottomBar.pet.random': 'ランダム',
  'bottomBar.pet.owner': '主人',
  'bottomBar.pet.target': 'ターゲット',
  'bottomBar.pet.title': 'レイヴンの命令',
  'bottomBar.pet.current': 'レイヴンはこのモードです',
  'bottomBar.pet.needTarget': '先にカラスの対象を選んでください',
  'bottomBar.summon.title': '召喚獣への命令',
  'bottomBar.summon.current': '召喚獣はこのモードです',
  'bottomBar.summon.needTarget': '先に召喚獣のターゲットを選んでください',
  'bottomBar.summon.normalTip': '通常：召喚獣はそばにいて攻撃しない',
  'bottomBar.summon.randomTip': 'ランダム：近くの敵を攻撃する',
  'bottomBar.summon.ownerTip': '主人：あなたが攻撃する相手を攻撃する',
  'bottomBar.summon.targetTip': 'ターゲット：現在のターゲットを倒すまで攻撃する',
  'exp.title': '経験値',
} satisfies Partial<Record<keyof typeof en, string>>;
