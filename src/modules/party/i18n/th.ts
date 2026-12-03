/** Thai text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "ไปหา {name} ไม่ได้ ตรวจสอบว่าสมาชิกออนไลน์อยู่และคุณสามารถย้ายไปยังแผนที่นั้นได้",
  'party.joined': 'คุณเข้าร่วมปาร์ตี้แล้ว',
} satisfies Partial<Record<keyof typeof en, string>>;
