/** hi text of `versions/shared/ui/hud/bottom_bar`. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'आइटम शॉप',
  'bottomBar.characterInfo': 'किरदार की जानकारी',
  'bottomBar.inventory': 'इन्वेंटरी',
  'bottomBar.friendList': 'दोस्तों की सूची',
  'bottomBar.noSkill': 'कोई स्किल नहीं (राइट क्लिक = हमला)',
  'bottomBar.emptySlot': '[{key}] खाली',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - क्लिक: स्किल सूची, राइट क्लिक: सादा हमला',
  'bottomBar.pickSkill': '[{key}] खाली - स्किल चुनने के लिए क्लिक करें',
  'bottomBar.boundSlot': '{name} [{key}] - बदलने के लिए राइट क्लिक करें',
  'bottomBar.clearSlot': 'स्लॉट [{key}] खाली छोड़ें',
  'bottomBar.pet.normal': 'सामान्य',
  'bottomBar.pet.random': 'रैंडम',
  'bottomBar.pet.owner': 'मालिक',
  'bottomBar.pet.target': 'लक्ष्य',
  'bottomBar.pet.title': 'कौवे का आदेश',
  'bottomBar.pet.current': 'कौवा इस मोड में है',
  'bottomBar.pet.needTarget': 'पहले कौवे के लिए एक लक्ष्य चुनें',
  'bottomBar.summon.title': 'आह्वान का आदेश',
  'bottomBar.summon.current': 'आह्वान इस मोड में है',
  'bottomBar.summon.needTarget': 'पहले आह्वान के लिए लक्ष्य चुनें',
  'bottomBar.summon.normalTip': 'सामान्य: आह्वान आपके साथ रहता है और हमला नहीं करता',
  'bottomBar.summon.randomTip': 'यादृच्छिक: पास की किसी भी चीज़ पर हमला करता है',
  'bottomBar.summon.ownerTip': 'मालिक: जिस पर आप हमला करें उस पर हमला करता है',
  'bottomBar.summon.targetTip': 'लक्ष्य: आपके मौजूदा लक्ष्य पर उसके मरने तक हमला करता है',
  'exp.title': 'अनुभव',
  'bottomBar.menu': 'मेनू',
} satisfies Partial<Record<keyof typeof en, string>>;
