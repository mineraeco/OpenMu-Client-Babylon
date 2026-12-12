import { describe, expect, it } from 'vitest';
import { classOf, itemStats, type HeroStats } from '@/controllers/item_rules';
import { learnSkillError } from './skillItems';

const CRYSTAL_OF_DESTRUCTION = { group: 12, num: 44 };
const CRYSTAL_OF_MULTI_SHOT = { group: 12, num: 45 };
const GAIN_HERO_STATUS = 2;

// Wire class numbers.
const BLADE_KNIGHT = 6;
const MUSE_ELF = 10;

const error = (item: { group: number; num: number }, charClass: number, level: number, questMissing: boolean) => {
  const { base, step } = classOf(charClass);
  const hero: HeroStats = {
    level, str: 999, agi: 999, vit: 999, ene: 999, cmd: 999,
    baseClass: base,
    stepClass: step,
  };
  return learnSkillError(item, itemStats(item)!, hero, [], 'client', i => questMissing && i === GAIN_HERO_STATUS);
};

describe('learnSkillError', () => {
  it('names the quest of Marlon when only that is missing for the Crystal of Destruction', () => {
    expect(error(CRYSTAL_OF_DESTRUCTION, BLADE_KNIGHT, 220, true)).toContain('Marlon');
    expect(error(CRYSTAL_OF_DESTRUCTION, BLADE_KNIGHT, 220, false)).toBeNull();
  });

  it('names the level before the quest', () => {
    const text = error(CRYSTAL_OF_DESTRUCTION, BLADE_KNIGHT, 219, true);
    expect(text).toContain('220');
    expect(text).not.toContain('Marlon');
  });

  it('asks for no quest on another crystal', () => {
    expect(error(CRYSTAL_OF_MULTI_SHOT, MUSE_ELF, 220, true)).toBeNull();
  });
});
