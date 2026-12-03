/** English text of the `party` window. See src/i18n/readme.md. */

const en = {
  'party.online': 'Online',
  'party.go': 'Go',
  'party.goTo': 'Go to {name}',
  'party.recruit': "Open AutoParty",
  'party.guildOnly': "Guild members only",
  'party.openGroups': "Open parties",
  'party.noOpenGroups': "No open parties on this channel.",
  'party.transfer': "Transfer leadership to {name}?",
  'party.unavailable': "The party changed or the action is unavailable.",
  'party.title': 'Party',
  'party.leader': 'Party leader',
  'party.leave': 'Leave the party',
  'party.kick': 'Kick {name}',
  'party.nearby': 'Nearby players',
  'party.nearbyEmpty': 'Stand next to a player to invite.',
  'party.tradeWith': 'Trade with {name}',
  'party.notInParty': 'Not in a party.',
  'party.invite': 'Invite',
  'party.shop': 'Shop',
};

export default en;

declare module '@/i18n' {
  interface TextOwners {
    'versions/shared/ui/windows/party': typeof en;
  }
}
