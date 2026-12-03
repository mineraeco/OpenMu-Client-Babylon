import { afterEach, expect, it } from 'vitest';
import { CharacterClassNumber } from '@/core/types';
import type { InProcessApi } from '../_api/host';
import { characterRanking, installHunting } from './hunting';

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
