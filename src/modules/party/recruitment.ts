import { moduleRequest } from '../moduleRequest';

export type PartyRule = { level: number; guild: boolean };
export type Opening = { leader: string; members: number; capacity: number; rule: PartyRule; eligible: boolean };
export type Recruitment = { id: number; result: boolean; own: PartyRule | null; maxLevel: number; members?: { name: string; online: boolean }[] | null; page: number; pages: number; openings: Opening[] };
type Command = { op: 'list' | 'close' } | ({ op: 'open' } & PartyRule) | { op: 'join' | 'transfer'; target: string };

export type PartyLocation = { map: number; x: number; y: number; warp: number | null };
type LocationReply = { id: number; location: PartyLocation | null };

const channel = moduleRequest<Recruitment | LocationReply>('Party', reply => 'location' in reply || Array.isArray(reply.openings));
export const installRecruitment = channel.install;
export async function requestRecruitment(command: Command, page = 0): Promise<Recruitment> {
  const reply = await channel.request({ ...command, page });
  if (!('openings' in reply)) throw new Error('Missing party directory');
  return reply;
}

export async function locatePartyMember(target: string): Promise<PartyLocation | null> {
  const reply = await channel.request({ op: 'locate', target });
  return 'location' in reply ? reply.location : null;
}
