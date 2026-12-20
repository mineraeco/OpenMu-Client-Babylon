/** Thai text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'ร้านไอเทม',
  'bottomBar.characterInfo': 'ข้อมูลตัวละคร',
  'bottomBar.inventory': 'กระเป๋า',
  'bottomBar.friendList': 'รายชื่อเพื่อน',
  'bottomBar.menu': 'เมนู',
  'bottomBar.noSkill': 'ไม่มีสกิล (คลิกขวา = โจมตี)',
  'bottomBar.emptySlot': '[{key}] ว่าง',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - คลิก: รายการสกิล, คลิกขวา: โจมตีธรรมดา',
  'bottomBar.pickSkill': '[{key}] ว่าง - คลิกเพื่อเลือกสกิล',
  'bottomBar.boundSlot': '{name} [{key}] - คลิกขวาเพื่อเปลี่ยน',
  'bottomBar.clearSlot': 'ปล่อยช่อง [{key}] ให้ว่าง',
  'bottomBar.pet.normal': 'ปกติ',
  'bottomBar.pet.random': 'สุ่ม',
  'bottomBar.pet.owner': 'เจ้าของ',
  'bottomBar.pet.target': 'เป้าหมาย',
  'bottomBar.pet.title': 'คำสั่งอีกา',
  'bottomBar.pet.current': 'อีกาอยู่ในโหมดนี้',
  'bottomBar.pet.needTarget': 'เลือกเป้าหมายให้อีกาก่อน',
  'bottomBar.summon.title': 'คำสั่งของสัตว์อัญเชิญ',
  'bottomBar.summon.current': 'สัตว์อัญเชิญอยู่ในโหมดนี้',
  'bottomBar.summon.needTarget': 'เลือกเป้าหมายให้สัตว์อัญเชิญก่อน',
  'bottomBar.summon.normalTip': 'ปกติ: สัตว์อัญเชิญอยู่กับคุณและไม่โจมตี',
  'bottomBar.summon.randomTip': 'สุ่ม: โจมตีทุกอย่างที่อยู่ใกล้',
  'bottomBar.summon.ownerTip': 'เจ้าของ: โจมตีสิ่งที่คุณโจมตี',
  'bottomBar.summon.targetTip': 'เป้าหมาย: โจมตีเป้าหมายปัจจุบันของคุณจนกว่าจะตาย',
  'exp.title': 'ค่าประสบการณ์',
} satisfies Partial<Record<keyof typeof en, string>>;
