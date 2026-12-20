import { defineItem } from '@/controllers/items';

/** The Talisman of Luck (TCL): Chaos Machine success +1% each, sold in the cash shop and won at Moss's casino. On the ground it uses the Chaos Talisman's model, the one this build ships. */
export default defineItem({
  Group: 14,
  Index: 53,
  ItemSlot: -1,
  Skill: 0,
  X: 1,
  Y: 1,
  Serial: 1,
  Opt: 1,
  Drop: 0,
  ItemName: 'Talisman of Luck',
  Valor: 0,
  ItemLvl: 0,
  szModelFolder: 'Item/partcharge4/',
  szModelName: 'strengamulet.glb',
});
