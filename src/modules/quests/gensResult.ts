import { t, type TextKey } from '../../i18n';

export type GensAction = 'join' | 'leave' | 'reward';

/** Highest result code of each gens answer which has its own text (`gens.<action>.<code>`). */
const GENS_RESULT_COUNT: Record<GensAction, number> = { join: 7, leave: 3, reward: 4 };

/** The line for the answer of a gens steward; unknown codes keep the number, so they can be reported. */
export function gensResultLine(action: GensAction, result: number): string {
  if (result === 0) return '✓ ' + t('common.ok');
  const known = result <= GENS_RESULT_COUNT[action];
  return '⚠ ' + (known ? t(`gens.${action}.${result}` as TextKey) : `${t('common.warning')} (${result})`);
}
