import type { Item } from '../../ecs/world';
import { classCanUse, learnableSkill, type HeroStats, type ItemStats } from '@/controllers/item_rules';
import { skillDisplayName } from '@/controllers/assets';
import { t } from '../../i18n';

/** Marlon's 'Gain Hero Status', its index in the legacy quest chain. */
const GAIN_HERO_STATUS_QUEST = 2;

/** Skills whose item also asks for a finished legacy quest (OpenMU `Orbs.cs`), by skill number. */
const REQUIRED_QUEST: Readonly<Record<number, number>> = {
  232: GAIN_HERO_STATUS_QUEST, // Crystal of Destruction -> Strike of Destruction
};

/**
 * Why `hero` cannot learn from `item` right now, or null when the use may
 * go to the server. `stats` are the item's effective requirements
 * (`itemStats(item)`, which already folds the skill's own level / energy
 * in); `known` are the skill numbers on the hero's list; `questMissing`
 * says whether the hero still has to finish a legacy quest.
 *
 * The original checks level, energy and strength in silence
 * (NewUIMyInventory.cpp:1899) and leaves class and "already learned" to the
 * server's refusal; every reason is spelled out here instead, in the order
 * the tooltip lists the requirements.
 */
export function learnSkillError(
  item: Item,
  stats: ItemStats,
  hero: HeroStats,
  known: readonly number[],
  attributesCheckedBy: 'client' | 'server' = 'client',
  questMissing: (index: number) => boolean = () => false
): string | null {
  const number = learnableSkill(item);
  if (number === undefined) return t('skills.teachesNothing');

  const name = skillDisplayName(number) ?? t('skills.thisSkill');

  if (!classCanUse(stats.def, hero)) {
    return t('skills.classCannotLearn', { name });
  }
  if (known.includes(number)) return t('skills.alreadyKnown', { name });

  const short = (label: string, required: number, have: number) =>
    t('skills.needMore', { label, required, name, more: required - have });

  if (hero.level < stats.reqLvl) return short('Level', stats.reqLvl, hero.level);
  const quest = REQUIRED_QUEST[number];
  if (quest !== undefined && questMissing(quest)) return t('skills.needMarlonQuest', { name });
  // The online server checks total attributes, including equipment and temporary bonuses.
  if (attributesCheckedBy === 'server') return null;
  if (hero.str < stats.reqStr) return short('Strength', stats.reqStr, hero.str);
  if (hero.agi < stats.reqAgi) return short('Agility', stats.reqAgi, hero.agi);
  if (hero.vit < stats.reqVit) return short('Vitality', stats.reqVit, hero.vit);
  if (hero.ene < stats.reqEne) return short('Energy', stats.reqEne, hero.ene);
  if (hero.cmd < stats.reqCmd) return short('Command', stats.reqCmd, hero.cmd);

  return null;
}
