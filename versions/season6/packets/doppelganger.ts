import { defineServerPacket } from './serverPacket';

/**
 * C1 BF 0E..14 - the Doppelganger event's answers (OpenMU `DoppelgangerEventViewPlugIn`,
 * docs/Packets/C1-BF-0E..14 in the server repository). The packet XML this client generates from
 * predates them, so they are hand-written like the map-server move. Every field is a byte at a fixed
 * offset (the play info's player list is not read), and `src/modules/events/doppelganger.ts` reads them.
 */

function define<Name extends string>(name: Name, subCode: number, length: number | undefined) {
  return defineServerPacket(name, 0xbf, subCode, length);
}

/** `C1 BF 0E`: 0 entered, 1 failed, 2 already started, 3 outlaw, 4 entrance open. */
export const DoppelgangerEnterResultPacket = define('DoppelgangerEnterResult', 0x0e, 5);
/** `C1 BF 0F`: the leading monster's position on the path, 0 (start) to 22 (magic circle). */
export const DoppelgangerMonsterPositionPacket = define('DoppelgangerMonsterPosition', 0x0f, 5);
/** `C1 BF 10`: 0 waiting, 1 ready, 2 playing, 3 ended. */
export const DoppelgangerStateUpdatePacket = define('DoppelgangerStateUpdate', 0x10, 5);
/** `C1 BF 11`: the ice walker appeared (0) or is gone (1), and its position. */
export const DoppelgangerIceWalkerStatePacket = define('DoppelgangerIceWalkerState', 0x11, 6);
/** `C1 BF 12`: the seconds left (little-endian short at 4) and the players' positions. */
export const DoppelgangerPlayInfoPacket = define('DoppelgangerPlayInfo', 0x12, undefined);
/** `C1 BF 13`: 0 success, 1 failed (died or left), 2 the monsters reached the magic circle. */
export const DoppelgangerResultPacket = define('DoppelgangerResult', 0x13, 12);
/** `C1 BF 14`: how many monsters may reach the magic circle (4) and how many did (5). */
export const DoppelgangerMonsterGoalPacket = define('DoppelgangerMonsterGoal', 0x14, 6);

export const DOPPELGANGER_PACKETS = [
  DoppelgangerEnterResultPacket,
  DoppelgangerMonsterPositionPacket,
  DoppelgangerStateUpdatePacket,
  DoppelgangerIceWalkerStatePacket,
  DoppelgangerPlayInfoPacket,
  DoppelgangerResultPacket,
  DoppelgangerMonsterGoalPacket,
] as const;
