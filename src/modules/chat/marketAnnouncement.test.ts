import { expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

await import('@versions/shared/skills/skillVisuals');
const { installNet } = await import('./net');
const { EventBus } = await import('@/core/eventBus');
const { Social } = await import('../social/social');
const { ChatLineType } = await import('./chat');
const { ServerMessagePacket } = await import('@versions/shared/packets/ServerToClientPackets');

it('routes server market publications to chat and keeps other blue notices in System', () => {
  installNet();
  for (const [message, type] of [
    ['[Mercado] Elf anunciou um item por 1 Bless.', ChatLineType.Chat],
    ['[Market] Knight listed an item for 20 Zen.', ChatLineType.Chat],
    ['Experience gained: 17', ChatLineType.System],
  ] as const) {
    const packet = ServerMessagePacket.createPacket(4 + message.length + 1);
    packet.Type = 1;
    packet.setMessage(message);
    EventBus.emit('ServerMessage', packet.buffer);
    expect(Social.chatLines.at(-1)?.type).toBe(type);
    const seller = message.startsWith('[Mercado]') ? 'Elf' : message.startsWith('[Market]') ? 'Knight' : undefined;
    expect(Social.chatLines.at(-1)?.embeddedSender).toBe(seller);
  }
});
