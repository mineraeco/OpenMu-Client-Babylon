/** English text of the `item_rules` controller. See src/i18n/readme.md. */

const en = {
  'options.compare.shift': 'Hold Shift',
  'options.compare.always': 'Always',
  'item.billionCoin': 'Billion Coin',
  'item.darkHorseSpirit': 'Spirit of Dark Horse',
  'item.darkRavenSpirit': 'Spirit of Dark Raven',
  'item.crestOfMonarch': 'Crest of Monarch',
  'item.signOfLord': 'Sign of Lord',
  'item.ringOfWarrior': 'Ring of Warrior',
  'item.ringOfGlory': 'Ring of Glory',
  'item.darkStone': 'Dark Stone',
  'item.starOfSacredBirth': 'Star of Sacred Birth',
  'item.firecracker': 'Firecracker',
  'item.heartOfLove': 'Heart of Love',
  'item.silverMedal': 'Silver Medal',
  'item.goldMedal': 'Gold Medal',
  'item.boxOfHeaven': 'Box of Heaven',
  'item.boxOfKundun': 'Box of Kundun',
  'item.heartOfDarkLord': 'Heart of Dark Lord',
  'item.orbOfGoblin': 'Orb of Goblin',
  'item.orbOfStoneGolem': 'Orb of Stone Golem',
  'item.orbOfAssassin': 'Orb of Assassin',
  'item.orbOfEliteYeti': 'Orb of Elite Yeti',
  'item.orbOfDarkKnight': 'Orb of Dark Knight',
  'item.orbOfBali': 'Orb of Bali',
  'item.orbOfSoldier': 'Orb of Soldier',
  'item.orbOfSplinterWolf': 'Orb of Splinter Wolf',
  'item.blueLuckyPouch': 'Blue Lucky Pouch',
  'item.redLuckyPouch': 'Red Lucky Pouch',
  'item.absoluteStaffOfArchangel': 'Absolute Staff of Archangel',
  'item.absoluteSwordOfArchangel': 'Absolute Sword of Archangel',
  'item.absoluteCrossbowOfArchangel': 'Absolute Crossbow of Archangel',
};

export default en;

declare module '@/i18n' {
  interface TextOwners {
    'src/controllers/item_rules': typeof en;
  }
}
