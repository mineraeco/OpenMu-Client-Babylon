/** German text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Item-Shop',
  'bottomBar.characterInfo': 'Charakterinformationen',
  'bottomBar.inventory': 'Inventar',
  'bottomBar.friendList': 'Freundesliste',
  'bottomBar.menu': 'Menü',
  'bottomBar.noSkill': 'Keine Fertigkeit (Rechtsklick = Angriff)',
  'bottomBar.emptySlot': '[{key}] leer',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint':
    ' - Klick: Fertigkeitenliste, Rechtsklick: normaler Angriff',
  'bottomBar.pickSkill': '[{key}] leer - klicken, um eine Fertigkeit zu wählen',
  'bottomBar.boundSlot': '{name} [{key}] - Rechtsklick zum Ändern',
  'bottomBar.clearSlot': 'Platz [{key}] leer lassen',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Zuf',
  'bottomBar.pet.owner': 'Herr',
  'bottomBar.pet.target': 'Ziel',
  'bottomBar.pet.title': 'Rabenbefehl',
  'bottomBar.pet.current': 'Der Rabe ist in diesem Modus',
  'bottomBar.pet.needTarget': 'Wähle zuerst ein Ziel für den Raben',
  'bottomBar.summon.title': 'Befehl der Beschwörung',
  'bottomBar.summon.current': 'Die Beschwörung ist in diesem Modus',
  'bottomBar.summon.needTarget': 'Wähle zuerst ein Ziel für die Beschwörung',
  'bottomBar.summon.normalTip': 'Normal: die Beschwörung bleibt bei dir und greift nicht an',
  'bottomBar.summon.randomTip': 'Zufällig: greift alles in der Nähe an',
  'bottomBar.summon.ownerTip': 'Besitzer: greift an, was du angreifst',
  'bottomBar.summon.targetTip': 'Ziel: greift dein aktuelles Ziel an, bis es stirbt',
  'exp.title': 'Erfahrung',
} satisfies Partial<Record<keyof typeof en, string>>;
