/** ur text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "{name} تک نہیں پہنچ سکتے۔ دیکھیں کہ کھلاڑی آن لائن ہے اور آپ اس کے نقشے تک جا سکتے ہیں۔",
  'party.joined': 'آپ پارٹی میں شامل ہو گئے۔',
} satisfies Partial<Record<keyof typeof en, string>>;
