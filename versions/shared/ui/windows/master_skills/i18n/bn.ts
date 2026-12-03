/** bn text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'মাস্টার লেভেল',
  'master.available': 'অবশিষ্ট পয়েন্ট',
  'master.reset': 'দক্ষতা রিসেট করুন',
  'master.resetConfirm': 'আবার বণ্টনের জন্য খরচ করা {points} মাস্টার পয়েন্ট ফেরত নেবেন?',
  'master.spendPoint': '{skill} স্কিলে {points} মাস্টার পয়েন্ট খরচ করবেন?',
  'master.spendPoints': '{skill} স্কিলে {points} মাস্টার পয়েন্ট খরচ করবেন?',
  'master.skillFallback': 'স্কিল {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
