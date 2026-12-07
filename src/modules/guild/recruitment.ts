import { observable, runInAction } from 'mobx';
import { moduleRequest } from '../moduleRequest';

export type GuildEntry = { id: string; name: string; pending: boolean; level: number; resets: number };
export type GuildBoard = { id: number; success: boolean; accepting: boolean; notice?: string; more: boolean; rows: GuildEntry[] };
type Command = { op: 'list' | 'open' | 'close' | 'apply' | 'approve' | 'reject' | 'transfer' | 'notice'; notice?: string; target?: string; search?: string; page?: number };

const channel = moduleRequest<GuildBoard>('Guild', reply => Array.isArray(reply.rows));
export const installGuildDirectory = channel.install;
export function guildDirectory(command: Command) { return channel.request(command); }

/** Applications waiting for the master's answer, as the last list the guild master read showed them. */
export const GuildApplications = observable({ pending: 0 });

/**
 * Keeps the pending count from a board the hero read. A master's list holds the applications (the
 * first page, so 16 or more reads as "some"); anyone else's holds the open guilds, not applications.
 */
export function noteGuildBoard(board: GuildBoard, master: boolean): void {
  runInAction(() => {
    GuildApplications.pending = master ? board.rows.length : 0;
  });
}
