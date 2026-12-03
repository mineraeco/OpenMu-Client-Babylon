/** eu text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "Konektatuta",
  'party.go': "Joan",
  'party.goTo': "Joan {name} jokalariarengana",
  'party.recruit': "Ireki AutoParty",
  'party.guildOnly': "Gremioko kideak soilik",
  'party.openGroups': "Talde irekiak",
  'party.noOpenGroups': "Ez dago talde irekirik kanal honetan.",
  'party.transfer': "Lidergoa {name} jokalariari eman?",
  'party.unavailable': "Taldea aldatu da edo ekintza ezin da egin.",
  'party.title': 'Taldea',
  'party.leader': 'Taldeburua',
  'party.leave': 'Utzi taldea',
  'party.kick': 'Kanporatu: {name}',
  'party.nearby': 'Inguruko jokalariak',
  'party.nearbyEmpty': 'Jarri jokalari baten ondoan gonbidatzeko.',
  'party.tradeWith': 'Trukatu honekin: {name}',
  'party.notInParty': 'Ez zaude talde batean.',
  'party.invite': 'Gonbidatu',
  'party.shop': 'Denda',
} satisfies Partial<Record<keyof typeof en, string>>;
