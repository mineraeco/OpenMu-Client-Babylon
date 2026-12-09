import { afterEach, expect, it } from 'vitest';
import { CharacterClassNumber } from '@/core/types';
import type { InProcessApi } from '../_api/host';
import { characterRanking, guildRanking, installHunting, killRanking } from './hunting';

afterEach(() => installHunting());

it('requests the selected base classes from the server before taking the top players', async () => {
  let receive: (packet: Uint8Array) => void;
  const commands: object[] = [];
  installHunting({
    onPacket(callback) { receive = callback; return () => {}; },
    sendPacket(packet) {
      const { id, ...command } = JSON.parse(new TextDecoder().decode(packet));
      commands.push(command);
      receive(new TextEncoder().encode(JSON.stringify({ id, ranking: [], own: { overall: 84, family: 29 } })));
    },
  } as InProcessApi);
  expect(await characterRanking()).toMatchObject({ ranking: [], own: { overall: 84, family: 29 } });
  await characterRanking([CharacterClassNumber.DarkWizard, CharacterClassNumber.DarkKnight]);
  expect(commands).toEqual([{ op: 'ranking' }, { op: 'ranking', classes: [0, 4] }]);
});

it('requests the CP board with the same family filters and personal placement', async () => {
  let receive: (packet: Uint8Array) => void;
  installHunting({
    onPacket(callback) { receive = callback; return () => {}; },
    sendPacket(packet) {
      const command = JSON.parse(new TextDecoder().decode(packet));
      expect(command.op).toBe('combatRanking');
      expect(command.classes).toEqual([CharacterClassNumber.DarkKnight]);
      receive(new TextEncoder().encode(JSON.stringify({ id: command.id, ranking: [], own: { overall: 31, family: 8, cp: 712.5 } })));
    },
  } as InProcessApi);
  expect((await characterRanking([CharacterClassNumber.DarkKnight], 'cp')).own?.cp).toBe(712.5);
});

it('asks for the guild board and reads the castle owner, or none', async () => {
  let receive: (packet: Uint8Array) => void;
  const owners = [{ name: 'Mekka', cp: 900, members: 10, master: 'Lord', position: 2 }, undefined];
  installHunting({
    onPacket(callback) { receive = callback; return () => {}; },
    sendPacket(packet) {
      const command = JSON.parse(new TextDecoder().decode(packet));
      expect(command.op).toBe('guildRanking');
      receive(new TextEncoder().encode(JSON.stringify({ id: command.id, ranking: [{ name: 'OVO', cp: 1200, members: 3, position: 1 }], castleOwner: owners.shift() })));
    },
  } as InProcessApi);
  const board = await guildRanking();
  expect(board.ranking[0]).toMatchObject({ name: 'OVO', cp: 1200, members: 3 });
  expect(board.castleOwner?.name).toBe('Mekka');
  expect((await guildRanking()).castleOwner).toBeNull();
});

it('asks for the PK and boss boards, all time or this week', async () => {
  let receive: (packet: Uint8Array) => void;
  const asked: { op: string; weekly: boolean }[] = [];
  installHunting({
    onPacket(callback) { receive = callback; return () => {}; },
    sendPacket(packet) {
      const command = JSON.parse(new TextDecoder().decode(packet));
      asked.push({ op: command.op, weekly: command.weekly });
      const own = command.op === 'pkRanking' ? { overall: 3, score: 4, kills: 4 } : undefined;
      receive(new TextEncoder().encode(JSON.stringify({ id: command.id, ranking: [{ name: 'Killer', classNumber: 0, score: 9, kills: 9, position: 1 }], own })));
    },
  } as InProcessApi);
  expect((await killRanking('pk')).own).toEqual({ overall: 3, score: 4, kills: 4 });
  const bosses = await killRanking('boss', true);
  expect(bosses.ranking[0]).toMatchObject({ name: 'Killer', score: 9 });
  expect(bosses.own).toBeNull();
  expect(asked).toEqual([{ op: 'pkRanking', weekly: false }, { op: 'bossRanking', weekly: true }]);
});

it('shows the integer part of CP in the selected language, including values just below a whole point', async () => {
  const { formatCombatPower } = await import('./hunting');
  expect(formatCombatPower(4615.9999, 'pt-BR')).toBe('4.615');
  expect(formatCombatPower(0.8, 'en')).toBe('0');
  expect(formatCombatPower(null, 'en')).toBe('–');
});

it('reads the active character score without fetching the leaderboard', async () => {
  const { characterCombatPower } = await import('./hunting');
  let receive: (packet: Uint8Array) => void;
  installHunting({
    onPacket(callback) { receive = callback; return () => {}; },
    sendPacket(packet) {
      const { id, op } = JSON.parse(new TextDecoder().decode(packet));
      expect(op).toBe('combatPower');
      receive(new TextEncoder().encode(JSON.stringify({ id, cp: 0 })));
    },
  } as InProcessApi);
  expect(await characterCombatPower()).toBe(0);
});
