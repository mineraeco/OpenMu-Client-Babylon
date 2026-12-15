import { EN_TEXT, t, type TextKey } from '@/i18n';

/** The colour of an achievement title, over the head and in the balloon. */
export const TITLE_COLOUR = 'rgb(255, 214, 92)';

/** A Spots monster's name in the current language (`monster.<number>`), else the name the server gave. */
export function monsterName(monster: number, fallback?: string | null): string {
  const key = ('monster.' + monster) as TextKey;
  return key in EN_TEXT ? t(key) : fallback ?? '#' + monster;
}

/**
 * The text of an achievement title in the current language (`title.<id>` of versions/shared/ui/i18n). A Spots
 * monster title names the monster in the same language.
 */
export function titleText(id: string, monster?: number | null): string {
  // The Genocider (357) and the Genocider Warrior (556) are genocided by a Genocider (owner, 14 December 2026).
  if (id === 'monsterSlayer' && (monster === 357 || monster === 556)) {
    return t('title.genocideOf', { genocider: monsterName(357), monster: monsterName(monster) });
  }
  return t(('title.' + id) as TextKey, { monster: monster == null ? '' : monsterName(monster) });
}
