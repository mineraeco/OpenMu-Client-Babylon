import { defineServerPacket } from './serverPacket';

/**
 * C1 F7 02 / 04 / 06 - the Imperial Guardian's answers (OpenMU `ImperialGuardianViewPlugIn`,
 * docs/Packets/C1-F7-02..06 in the server repository). The packet XML this client generates from
 * predates them, so they are hand-written like the Doppelganger ones. The integers sit at offset 8,
 * aligned to 4 bytes; `src/modules/events/imperialGuardian.ts` reads them.
 */

function define<Name extends string>(name: Name, subCode: number, length: number) {
  return defineServerPacket(name, 0xf7, subCode, length);
}

/** `C1 F7 02`: result (4), day 1-7 (5), zone from 1 (6), weather (7), remaining milliseconds (8). */
export const ImperialGuardianEnterResultPacket = define('ImperialGuardianEnterResult', 0x02, 12);
/** `C1 F7 04`: timer type (4: 0 loot, 1 standby, 2 time attack), remaining milliseconds (8), monsters left (12). */
export const ImperialGuardianTimerPacket = define('ImperialGuardianTimer', 0x04, 16);
/** `C1 F7 06`: result (4: 0 failed, 1 zone cleared, 2 success) and the experience reward (8). */
export const ImperialGuardianResultPacket = define('ImperialGuardianResult', 0x06, 12);

export const IMPERIAL_GUARDIAN_PACKETS = [
  ImperialGuardianEnterResultPacket,
  ImperialGuardianTimerPacket,
  ImperialGuardianResultPacket,
] as const;
