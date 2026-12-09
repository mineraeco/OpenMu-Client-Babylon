/** Thai text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'โกลเด้นอาร์เชอร์',
  'goldenArcher.intro1': 'นำเรนาของเจ้ามาให้ข้า',
  'goldenArcher.intro2': 'แล้วข้าจะลงทะเบียนให้',
  'goldenArcher.intro3': 'ผู้ที่ขยันย่อมได้รางวัล',
  'goldenArcher.renaLabel': 'เรนาในกระเป๋า',
  'goldenArcher.registeredLabel': 'เรนาที่ลงทะเบียนแล้ว',
  'goldenArcher.register': 'ลงทะเบียน',
  'entryStatus.open': "เปิดอยู่",
  'entryStatus.busy': "มีปาร์ตี้อยู่ข้างใน",
  'entryStatus.running': "กำลังดำเนินอยู่",
  'entryStatus.opensIn': "เปิดในอีก {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
