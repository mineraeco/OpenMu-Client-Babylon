/** Spanish text of the `party` window. */

import type en from './en';

export default {
  'party.online': "En línea",
  'party.go': "Ir",
  'party.goTo': "Ir con {name}",
  'party.recruit': "Abrir AutoParty",
  'party.guildOnly': "Solo miembros del gremio",
  'party.openGroups': "Grupos abiertos",
  'party.noOpenGroups': "No hay grupos abiertos en este canal.",
  'party.transfer': "¿Transferir el liderazgo a {name}?",
  'party.unavailable': "El grupo ha cambiado o la acción no está disponible.",
  'party.title': 'Grupo',
  'party.leader': 'Líder del grupo',
  'party.leave': 'Salir del grupo',
  'party.kick': 'Expulsar a {name}',
  'party.nearby': 'Jugadores cercanos',
  'party.nearbyEmpty': 'Ponte junto a un jugador para invitarlo.',
  'party.tradeWith': 'Intercambiar con {name}',
  'party.notInParty': 'No estás en un grupo.',
  'party.invite': 'Invitar',
  'party.shop': 'Tienda',
} satisfies Partial<Record<keyof typeof en, string>>;
