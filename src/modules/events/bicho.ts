import { observable, runInAction } from 'mobx';
import { i18n, t } from '../../i18n';
import { monsterDisplayName } from '@versions/shared/monsters/monstersDatabase';
import { bichoBetRequest, listenBicho, type BichoDrawNotice, type BichoKind, type BichoState } from '../hero/hunting';
import { Hero } from '../hero';
import { Notices } from '../chat/notices';
import { Social } from '../social/social';
import type { EventLayer } from './layer';

/**
 * MekkaMU: the Jogo do Bicho. Talking to the Bicheiro in the bar of Lorencia opens the window (`hero/hunting.ts`);
 * a bet takes its WCoin at once, and the server draws the number every day and pays the winners.
 * Read by `versions/shared/ui/windows/events/bichoWindow.tsx`.
 */

const state = observable(
  { table: null as BichoState | null, betting: false, message: null as string | null, placed: false },
  {},
  { deep: false }
);

/** The Bicheiro's window, or null when it is closed. */
export function bichoState(): { table: BichoState; betting: boolean; message: string | null; placed: boolean } | null {
  return state.table && { table: state.table, betting: state.betting, message: state.message, placed: state.placed };
}

export function closeBicho(): void {
  runInAction(() => {
    state.table = null;
    state.message = null;
    state.placed = false;
  });
}

/** The animal of a group (1 to 25) by the name of its monster. */
export function bichoAnimalName(table: Pick<BichoState, 'animals'>, group: number): string {
  const monster = table.animals[group - 1];
  return monster === undefined ? String(group) : monsterDisplayName(monster);
}

/** The four numbers (dezenas) of an animal: 01 to 04 for the first, 97 to 00 for the last. */
export function bichoDezenas(group: number): string[] {
  return [1, 2, 3, 4].map(step => String(((group - 1) * 4 + step) % 100).padStart(2, '0'));
}

/** How a guess reads: the animal's name, or the number with its digits. */
export function bichoGuessText(table: Pick<BichoState, 'animals'>, kind: BichoKind, guess: number): string {
  return kind === 1 ? bichoAnimalName(table, guess) : String(guess).padStart(kind, '0');
}

/** Why the server refused a bet, as the line the hero reads. */
function refusalText(refusal: string, table: BichoState | null): string {
  switch (refusal) {
    case 'wcoin': return t('event.casinoNoWCoin');
    case 'closed': return t('event.bichoClosed');
    case 'limit': return t('event.bichoLimit', { limit: (table?.dailyLimit ?? 0).toLocaleString(i18n.language) });
    case 'kindLimit': return t('event.bichoKindLimit');
    case 'amount': return t('event.bichoAmount', { minimum: table?.minimum ?? 0 });
    case 'guess': return t('event.bichoGuess');
    case 'npc': return t('event.bichoAway');
    default: return t('event.casinoFailed');
  }
}

/** Places a bet; the window shows the bet or why it was refused. True when it went through. */
export async function placeBicho(kind: BichoKind, guess: number, amount: number): Promise<boolean> {
  if (!state.table || state.betting) return false;
  runInAction(() => {
    state.betting = true;
    state.message = null;
    state.placed = false;
  });
  const answer = await bichoBetRequest(kind, guess, amount).catch(() => ({ refusal: 'failed', state: undefined }));
  runInAction(() => {
    state.betting = false;
    if (state.table && answer.state) state.table = answer.state;
    state.message = answer.refusal ? refusalText(answer.refusal, state.table) : null;
    state.placed = !answer.refusal;
    if (answer.state) Hero.wcoin = answer.state.wcoin;
  });
  return !answer.refusal;
}

function receive(next: BichoState): void {
  runInAction(() => {
    state.table = next;
    state.message = null;
    state.placed = false;
  });
}

/** The day's number for everyone: the golden notice and a line in the log; a winner reads the prize too. */
function drawn(draw: BichoDrawNotice): void {
  const number = String(draw.number).padStart(4, '0');
  const animal = monsterDisplayName(draw.monster);
  const line = t('event.bichoDrawn', { number, animal, group: draw.animal });
  Notices.create(line);
  Social.systemMessage(line);
  if (draw.prize > 0) {
    const won = t('event.bichoYouWon', { prize: draw.prize.toLocaleString(i18n.language) });
    Notices.create(won);
    Social.systemMessage(won);
  }
}

/** Registers the Bicheiro's listeners; the events module installs them (module.ts). */
export function installBicho(): void {
  listenBicho(receive, drawn);
}

export const bichoLayer: EventLayer = {
  name: 'bicho',
  reset: closeBicho,
  state: () => ({ open: state.table !== null, running: false }),
};
