import { moduleRequest } from '../moduleRequest';

export type GuildEntry = { id: string; name: string; pending: boolean; level: number; resets: number };
export type GuildBoard = { id: number; success: boolean; accepting: boolean; notice?: string; more: boolean; rows: GuildEntry[] };
type Command = { op: 'list' | 'open' | 'close' | 'apply' | 'approve' | 'reject' | 'transfer' | 'notice'; notice?: string; target?: string; search?: string; page?: number };

const channel = moduleRequest<GuildBoard>('Guild', reply => Array.isArray(reply.rows));
export const installGuildDirectory = channel.install;
export function guildDirectory(command: Command) { return channel.request(command); }
