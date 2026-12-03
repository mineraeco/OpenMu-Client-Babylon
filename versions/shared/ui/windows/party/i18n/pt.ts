/** Portuguese text of the `party` window. */

import type en from './en';

export default {
  'party.online': 'Online',
  'party.go': 'Ir',
  'party.goTo': 'Ir até {name}',
  'party.recruit': "Abrir AutoParty",
  'party.guildOnly': "Só membros da guilda",
  'party.openGroups': "Grupos abertos",
  'party.noOpenGroups': "Nenhum grupo aberto neste canal.",
  'party.transfer': "Transferir a liderança para {name}?",
  'party.unavailable': "O grupo mudou ou a ação está indisponível.",
  'party.title': 'Grupo',
  'party.leader': 'Líder do grupo',
  'party.leave': 'Sair do grupo',
  'party.kick': 'Expulsar {name}',
  'party.nearby': 'Jogadores por perto',
  'party.nearbyEmpty': 'Fique ao lado de um jogador para convidá-lo.',
  'party.tradeWith': 'Trocar com {name}',
  'party.notInParty': 'Você não está em um grupo.',
  'party.invite': 'Convidar',
  'party.shop': 'Loja',
} satisfies Partial<Record<keyof typeof en, string>>;
