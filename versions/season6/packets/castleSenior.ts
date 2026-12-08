import { defineServerPacket } from './serverPacket';

/**
 * The Castle Siege answers whose length this fork's server changed after the client's packet XML
 * was generated (server `ServerToClientPackets.xml`): the defense answers carry the NPC number and
 * index as 4-byte integers from offset 8, and the guard info the unit price at 16.
 * `src/modules/events/castleSenior.ts` reads them.
 */

/** `C1 B2 05`: result (4), NPC number (8) and index (12). */
export const CastleSiegeDefenseBuyResponsePacket = defineServerPacket('CastleSiegeDefenseBuyResponse', 0xb2, 0x05, 16);
/** `C1 B2 06`: result (4), NPC number (8), index (12), HP (16) and maximum HP (20). */
export const CastleSiegeDefenseRepairResponsePacket = defineServerPacket('CastleSiegeDefenseRepairResponse', 0xb2, 0x06, 24);
/** `C1 B2 07`: result (4), NPC number (8), index (12), upgrade type (16) and level (20). */
export const CastleSiegeDefenseUpgradeResponsePacket = defineServerPacket('CastleSiegeDefenseUpgradeResponse', 0xb2, 0x07, 24);
/** `C1 B9 03`: access (4), open (5), fee (8), maximum fee (12) and fee step (16). */
export const CastleSiegeHuntingZoneGuardInfoPacket = defineServerPacket('CastleSiegeHuntingZoneGuardInfo', 0xb9, 0x03, 20);

export const CASTLE_SENIOR_PACKETS = [
  CastleSiegeDefenseBuyResponsePacket,
  CastleSiegeDefenseRepairResponsePacket,
  CastleSiegeDefenseUpgradeResponsePacket,
  CastleSiegeHuntingZoneGuardInfoPacket,
] as const;
