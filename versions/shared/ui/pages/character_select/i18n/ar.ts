/** ar text of `versions/shared/ui/pages/character_select`. */

import type en from './en';

export default {
  'characters.loading': 'جار تحميل الشخصيات...',
  'characters.select': 'اختر شخصية',
  'characters.hint.select': 'اختيار',
  'characters.hint.zoomIn': 'تقريب',
  'characters.hint.zoomOut': 'تبعيد',
  'characters.create': 'إنشاء شخصية',
  'characters.enter': 'الدخول إلى اللعبة',
  'characters.delete': 'حذف',
  'characters.menu': 'القائمة',
  'characters.slots': '{count} من {max} شخصيات',
  'characters.pickHint': 'انقر على شخصية لاختيارها',
  'characters.none': 'ليس لديك شخصية بعد',
  'characters.name': 'اسم الشخصية',
  'characters.namePlaceholder': 'اكتب الاسم هنا',
  'characters.nameRule': 'من {min} إلى {max} حروف أو أرقام، بدون مسافات',
  'class.desc.darkWizard':
    'مملكة السحرة، من سلالة Arka. بنيته الجسدية ضعيفة، لكنه يملك قوة هائلة ويتحكم بتعاويذ الهجوم بحرية.',
  'class.desc.darkKnight':
    'مملكة الفرسان، من سلالة Lorencia. بقوته الهائلة وبراعته في المبارزة يستطيع استخدام معظم أسلحة القتال القريب.',
  'class.desc.elf': 'مملكة الإلف، من سلالة Noria. سيدة الأقواس والسهام، وتتقن تعاويذ متنوعة.',
  'class.desc.summoner':
    'عقلها القوي وبصيرتها الفائقة يولدان أقوى تعاويذ اللعنة. كما تستدعي كائنات من عالم آخر وتصب عليها سحرها المدمر.',
  'class.desc.rageFighter':
    'الورثة الشرعيون لفرسان Karutan الملكيين، ومقاتلون بارعون ذوو قوة جسدية هائلة. كما يساندون أعضاء الفريق بتعزيزات مساعدة.',
  'class.desc.magicGladiator':
    'شخصية مركبة تجمع خصائص Dark Knight و Dark Wizard. بارع في القتال القريب ويتحكم بالتعاويذ بحرية.',
  'class.desc.darkLord': 'شخصية ذات كاريزما، تقود الجنود وتتحكم بالروح المظلمة والجواد المظلم.',
} satisfies Partial<Record<keyof typeof en, string>>;
