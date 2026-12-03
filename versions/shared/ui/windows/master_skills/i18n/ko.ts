/** Korean text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': '마스터 레벨',
  'master.available': '남은 포인트',
  'master.reset': '스킬 초기화',
  'master.resetConfirm': '사용한 마스터 포인트 {points}점을 모두 돌려받아 다시 분배하시겠습니까?',
  'master.spendPoint': '마스터 포인트 {points}을(를) {skill}에 쓸까요?',
  'master.spendPoints': '마스터 포인트 {points}을(를) {skill}에 쓸까요?',
  'master.skillFallback': '스킬 {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
