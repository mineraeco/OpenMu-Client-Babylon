/** French text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Boutique',
  'bottomBar.characterInfo': 'Informations du personnage',
  'bottomBar.inventory': 'Inventaire',
  'bottomBar.friendList': 'Liste d’amis',
  'bottomBar.menu': 'Menu',
  'bottomBar.noSkill': 'Aucune compétence (clic droit = attaque)',
  'bottomBar.emptySlot': '[{key}] vide',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint':
    ' - clic : liste des compétences, clic droit : attaque simple',
  'bottomBar.pickSkill': '[{key}] vide - cliquez pour choisir une compétence',
  'bottomBar.boundSlot': '{name} [{key}] - clic droit pour changer',
  'bottomBar.clearSlot': 'Laisser l’emplacement [{key}] vide',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Alé',
  'bottomBar.pet.owner': 'Mtr',
  'bottomBar.pet.target': 'Cib',
  'bottomBar.pet.title': 'Ordre du corbeau',
  'bottomBar.pet.current': 'Le corbeau est dans ce mode',
  'bottomBar.pet.needTarget': 'Choisissez d’abord une cible pour le corbeau',
  'bottomBar.summon.title': 'Ordre de l\'invocation',
  'bottomBar.summon.current': 'L\'invocation est dans ce mode',
  'bottomBar.summon.needTarget': 'Choisissez d\'abord une cible pour l\'invocation',
  'bottomBar.summon.normalTip': 'Normal : l\'invocation reste avec vous et n\'attaque pas',
  'bottomBar.summon.randomTip': 'Aléatoire : attaque tout ce qui est proche',
  'bottomBar.summon.ownerTip': 'Maître : attaque ce que vous attaquez',
  'bottomBar.summon.targetTip': 'Cible : attaque votre cible actuelle jusqu\'à sa mort',
  'exp.title': 'Expérience',
} satisfies Partial<Record<keyof typeof en, string>>;
