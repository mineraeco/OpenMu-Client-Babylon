/** English text of the `skill_tooltip` UI component. See src/i18n/readme.md. */

const en = {
  'skills.tooltip.unknown': 'Unknown skill',
  'skills.tooltip.class': 'Cannot be used by your class',
  'skills.tooltip.weapon': 'Requires the weapon that carries it',
  'skills.tooltip.cooldown': 'Not ready yet',
  'skills.tooltip.level': 'Requires level {level}',
  'skills.tooltip.energy': 'Requires energy {energy}',
  'skills.tooltip.mana': 'Not enough mana ({mana})',
  'skills.tooltip.ag': 'Not enough AG ({ag})',
  'skills.tooltip.safezone': 'Cannot be used in a safe zone',
  'skills.unnamed': 'Skill #{number}',
  'skills.named': '{name} (Lv.{level})',
  'skills.damage': 'Skill damage +{value}',
  'skills.distance': 'Distance: {value}',
  'skills.mana': 'Mana: {value}',
  'skills.ag': 'AG: {value}',
  'skills.readyIn': 'Ready in {seconds} s',
  'skills.delay': 'Delay: {seconds} s',
  'skillTip.damageRange': "Damage now: {min} ~ {max}",
  'skillTip.healAmount': "Heals {amount} HP",
  'skillTip.shieldAmount': "Restores {amount} SD",
  'buffStat.finalDefense': "Final Defense",
  'buffStat.greaterDamage': "Greater Damage Bonus",
  'buffStat.soulBarrierDecrement': "Soul Barrier Damage Receive Decrement",
  'buffStat.soulBarrierManaToll': "Soul Barrier Mana Toll Per Received Hit",
  'buffStat.criticalChance': "Critical Damage Chance",
  'buffStat.defenseRate': "Defense Rate (PvM)",
  'buffStat.attackSpeed': "Attack Speed Any",
  'buffStat.swellHealth': "Swell Life Health Increase",
  'buffStat.swellMana': "Swell Life Mana Increase",
  'buffStat.maxWizardry': "Maximum Wizardry Base Damage",
  'buffStat.minWizardry': "Minimum Wizardry Base Damage",
  'buffStat.defenseDecrement': "Defense Decrement",
  'buffStat.blockBonus': "Increase Block Bonus",
  'buffStat.movementSpeed': "Movement Speed Factor",
  'buffStat.ignoreDefense': "Defense Ignore Chance",
  'buffStat.vitality': "Total Vitality",
  'buffStat.manaUsage': "Mana Usage Reduction",
};

export default en;

declare module '@/i18n' {
  interface TextOwners {
    'versions/shared/ui/components/skill_tooltip': typeof en;
  }
}
