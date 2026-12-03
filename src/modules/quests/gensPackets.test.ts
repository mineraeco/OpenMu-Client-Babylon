import { describe, expect, it } from 'vitest';
import { GensJoinRequestPacket, GensRewardRequestPacket, GensTypeEnum } from '@versions/shared/packets/ClientToServerPackets';

describe('Season 6 Gens steward actions', () => {
  it.each([GensTypeEnum.Duprian, GensTypeEnum.Vanert])('keeps the action and family in separate bytes for family %i', gens => {
    for (const Packet of [GensJoinRequestPacket, GensRewardRequestPacket]) {
      const packet = Packet.createPacket();
      packet.GensType = gens;
      expect(Array.from(new Uint8Array(packet.buffer.buffer))).toEqual([0xc1, 5, 0xf8, Packet.SubCode, gens]);
    }
  });
});
