/** bn text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "{name}-এর কাছে পৌঁছানো যাচ্ছে না। খেলোয়াড় অনলাইনে আছে কি না এবং তার মানচিত্রে যাওয়া যায় কি না দেখুন।",
  'party.joined': 'আপনি পার্টিতে যোগ দিয়েছেন।',
} satisfies Partial<Record<keyof typeof en, string>>;
