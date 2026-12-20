/** Spanish text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Tienda',
  'bottomBar.characterInfo': 'Información del personaje',
  'bottomBar.inventory': 'Inventario',
  'bottomBar.friendList': 'Lista de amigos',
  'bottomBar.menu': 'Menú',
  'bottomBar.noSkill': 'Sin habilidad (clic derecho = ataque)',
  'bottomBar.emptySlot': '[{key}] vacío',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint':
    ' - clic: lista de habilidades, clic derecho: ataque normal',
  'bottomBar.pickSkill': '[{key}] vacío - haz clic para elegir una habilidad',
  'bottomBar.boundSlot': '{name} [{key}] - clic derecho para cambiar',
  'bottomBar.clearSlot': 'Dejar vacía la ranura [{key}]',
  'bottomBar.pet.normal': 'Nor',
  'bottomBar.pet.random': 'Alz',
  'bottomBar.pet.owner': 'Amo',
  'bottomBar.pet.target': 'Obj',
  'bottomBar.pet.title': 'Orden del cuervo',
  'bottomBar.pet.current': 'El cuervo está en este modo',
  'bottomBar.pet.needTarget': 'Elige antes un objetivo para el cuervo',
  'bottomBar.summon.title': 'Orden de la invocación',
  'bottomBar.summon.current': 'La invocación está en este modo',
  'bottomBar.summon.needTarget': 'Elige antes un objetivo para la invocación',
  'bottomBar.summon.normalTip': 'Normal: la invocación se queda contigo y no ataca',
  'bottomBar.summon.randomTip': 'Al azar: ataca a lo que tenga cerca',
  'bottomBar.summon.ownerTip': 'Amo: ataca a lo que tú atacas',
  'bottomBar.summon.targetTip': 'Objetivo: ataca a tu objetivo actual hasta que muera',
  'exp.title': 'Experiencia',
} satisfies Partial<Record<keyof typeof en, string>>;
