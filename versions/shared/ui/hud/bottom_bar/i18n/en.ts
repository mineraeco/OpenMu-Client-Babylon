/** English text of the `bottom_bar` HUD element. See src/i18n/readme.md. */

const en = {
  'bottomBar.itemShop': 'Item Shop',
  'bottomBar.characterInfo': 'Character Information',
  'bottomBar.inventory': 'Inventory',
  'bottomBar.friendList': 'Friend List',
  'bottomBar.menu': 'Menu',
  'bottomBar.noSkill': 'No skill (right click = attack)',
  'bottomBar.emptySlot': '[{key}] empty',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - click: skill list, right click: plain attack',
  'bottomBar.pickSkill': '[{key}] empty - click to choose a skill',
  'bottomBar.boundSlot': '{name} [{key}] - right click to change',
  'bottomBar.clearSlot': 'Leave slot [{key}] empty',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Rnd',
  'bottomBar.pet.owner': 'Own',
  'bottomBar.pet.target': 'Tgt',
  'bottomBar.pet.title': 'Raven command',
  'bottomBar.pet.current': 'The raven is in this mode',
  'bottomBar.pet.needTarget': 'Select a target for the raven first',
  'bottomBar.summon.title': 'Summon command',
  'bottomBar.summon.current': 'The summon is in this mode',
  'bottomBar.summon.needTarget': 'Select a target for the summon first',
  'bottomBar.summon.normalTip': 'Normal: the summon stays with you and does not attack',
  'bottomBar.summon.randomTip': 'Random: attacks anything near',
  'bottomBar.summon.ownerTip': 'Owner: attacks what you attack',
  'bottomBar.summon.targetTip': 'Target: attacks your current target until it dies',

  'exp.title': 'Experience',
};

export default en;

declare module '@/i18n' {
  interface TextOwners {
    'versions/shared/ui/hud/bottom_bar': typeof en;
  }
}
