import { describe, expect, it } from 'vitest';
import { CashShopOpenStateResponsePacket, CashShopPointInfoPacket } from '../../shared/packets/ServerToClientPackets';

describe('Season 6 item shop', () => {
  it('reads the server permission and all three little-endian balances', () => {
    const opened = new CashShopOpenStateResponsePacket(new DataView(Uint8Array.of(0xc1, 5, 0xd2, 2, 1).buffer));
    expect(opened.IsAllowed).toBe(true);
    const data = new DataView(new ArrayBuffer(45));
    [13, 21, 37].forEach((offset, i) => data.setFloat64(offset, (i + 1) * 257, true));
    const points = new CashShopPointInfoPacket(data);
    expect([points.WCoinC, points.WCoinP, points.GoblinPoints]).toEqual([257, 514, 771]);
  });
});
