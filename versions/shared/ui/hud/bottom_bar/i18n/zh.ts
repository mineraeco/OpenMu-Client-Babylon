/** Chinese text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': '商城',
  'bottomBar.characterInfo': '角色信息',
  'bottomBar.inventory': '背包',
  'bottomBar.friendList': '好友列表',
  'bottomBar.menu': '菜单',
  'bottomBar.noSkill': '无技能（右键＝普通攻击）',
  'bottomBar.emptySlot': '[{key}] 空',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - 左键：技能列表，右键：普通攻击',
  'bottomBar.pickSkill': '[{key}] 空 - 点击选择技能',
  'bottomBar.boundSlot': '{name} [{key}] - 右键更换',
  'bottomBar.clearSlot': '将 [{key}] 格留空',
  'bottomBar.pet.normal': '普通',
  'bottomBar.pet.random': '随机',
  'bottomBar.pet.owner': '主人',
  'bottomBar.pet.target': '目标',
  'bottomBar.pet.title': '乌鸦指令',
  'bottomBar.pet.current': '乌鸦正处于此模式',
  'bottomBar.pet.needTarget': '请先为乌鸦选择目标',
  'bottomBar.summon.title': '召唤兽指令',
  'bottomBar.summon.current': '召唤兽处于此模式',
  'bottomBar.summon.needTarget': '请先为召唤兽选择目标',
  'bottomBar.summon.normalTip': '普通：召唤兽跟随你，不攻击',
  'bottomBar.summon.randomTip': '随机：攻击附近的任何目标',
  'bottomBar.summon.ownerTip': '主人：攻击你攻击的目标',
  'bottomBar.summon.targetTip': '目标：攻击你当前的目标直到其死亡',
  'exp.title': '经验',
} satisfies Partial<Record<keyof typeof en, string>>;
