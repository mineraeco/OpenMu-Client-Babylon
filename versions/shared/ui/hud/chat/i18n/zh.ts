/** Chinese text of the `chat` HUD element. */

import type en from './en';

export default {
  'chat.channel': '频道',
  'chat.global': '全服',
  'chat.optimized': '优化模式（隐藏消息）',
  'chat.normal': '普通',
  'chat.gens': '门派',
  'chat.blockWhisper': '屏蔽密语',
  'chat.system': '系统消息',
  'chat.minimize': '收起聊天窗口',
  'chat.expand': '展开聊天窗口',
  'chat.log': '聊天记录',
  'chat.frame': '边框',
  'chat.size': '大小',
  'chat.alpha': '透明度',
  'chat.whisperOff': '密语已关闭（F3）',
  'chat.emoji.button': '表情符号',
  'chat.emoji.recent': '最近使用',
  'chat.latest': '回到最新消息',
} satisfies Partial<Record<keyof typeof en, string>>;
