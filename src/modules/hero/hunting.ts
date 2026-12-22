import type { CharacterClassNumber } from '@/core/types';
import { moduleRequest } from '../moduleRequest';
import type { InProcessApi } from '../_api/host';

export type Gem = 'chaos' | 'bless' | 'soul' | 'life';
export type Rewards = {
  dailyMultiplier?: number;
  claimedQuantities?: Record<number, number>;
  loginDays: number;
  loginReady: boolean;
  daily: number;
  weekly: number;
  weeklyTargetMinutes?: number;
  claimed: number[];
  result: 'status' | 'locked' | 'delivered' | 'claimed';
  day: string;
  pending?: number;
};
export type MonsterHealth = { type: number; level: number; hp: number; max: number; boss: boolean };

const rewards = moduleRequest<{ id: number; rewards: Rewards }>('Playtime', r => Array.isArray(r.rewards?.claimed));
export type RankingMode = 'resets' | 'cp';
export type RankedCharacter = { name: string; classNumber: CharacterClassNumber; level?: number; masterLevel?: number; resets?: number; cp?: number; position?: number };
export type CharacterLeaderboard = { ranking: RankedCharacter[]; own?: { overall: number; family: number; cp?: number } | null };
export type RankedGuild = { name: string; cp: number; members: number; master?: string | null; position: number };
export type GuildLeaderboard = { ranking: RankedGuild[]; castleOwner: RankedGuild | null };
// One channel for all boards, so their request ids never collide.
const ranking = moduleRequest<(CharacterLeaderboard | GuildLeaderboard | KillLeaderboard) & { id: number }>('Ranking', r => Array.isArray(r.ranking));
export function characterRanking(classes: readonly CharacterClassNumber[] = [], mode: RankingMode = 'resets'): Promise<CharacterLeaderboard> {
  return ranking.request({ op: mode === 'cp' ? 'combatRanking' : 'ranking', classes: classes.length ? classes : undefined }) as Promise<CharacterLeaderboard>;
}
/** The guilds by the summed CP of their members, with the Castle Siege owner (`mu_plugins.guild_leaderboard`). */
export async function guildRanking(): Promise<GuildLeaderboard> {
  const board = await ranking.request({ op: 'guildRanking' }) as GuildLeaderboard;
  return { ranking: board.ranking, castleOwner: board.castleOwner ?? null };
}
export type KillBoard = 'pk' | 'boss' | 'tower' | 'coliseum';
const KILL_BOARD_OPS: Record<KillBoard, string> = { pk: 'pkRanking', boss: 'bossRanking', tower: 'towerRanking', coliseum: 'coliseumRanking' };
/** The Coliseum board also counts the fights, losses and draws; its score is the wins. */
type FightCounts = { fights?: number; losses?: number; draws?: number };
export type RankedKiller = { name: string; classNumber: CharacterClassNumber; score: number; kills: number; position: number } & FightCounts;
export type KillLeaderboard = { ranking: RankedKiller[]; own: ({ overall: number; score: number; kills: number } & FightCounts) | null };
/**
 * PK kills that raised the PK level, or boss points of the top damage dealer (`mu_plugins.pk_leaderboard` / `boss_leaderboard`), all time or this week (from Monday).
 * The tower board's score is the highest floor (`tower_leaderboard`), without a week: `party` picks the party tower's board.
 */
export async function killRanking(board: KillBoard, weekly = false, party = false): Promise<KillLeaderboard> {
  const result = await ranking.request({ op: KILL_BOARD_OPS[board], weekly, party }) as unknown as KillLeaderboard;
  return { ranking: result.ranking, own: result.own ?? null };
}
/** One member in the ranking of its gens: by contribution, with the points won this week. */
export type GensWarMember = { name: string; contribution: number; rank: number; place: number; week: number };
type GensPoints = { duprian: number; vanert: number };
/**
 * The weekly war of the gens in Vulcanus (`mu_plugins.gens_war_board`): the points of this and the last week,
 * the last week's winner (1 Duprian, 2 Vanert, 0 none) and its bonus, the character's membership and the ranking.
 */
export type GensWarBoard = {
  weekEnds: string; week: GensPoints; lastWeek: GensPoints; winner: 0 | 1 | 2; members: GensPoints;
  me: { gens: 1 | 2; contribution: number; rank: number; place: number; week: number } | null;
  ranking: { duprian: GensWarMember[]; vanert: GensWarMember[] };
  bonus: { experience: number; drop: number };
};
/** MekkaMU: the bonus of last week's gens war the hero has now (gens 0: none), shown in the buff bar. */
export type GensBonus = { gens: 0 | 1 | 2; experience: number; drop: number };
let onGensBonus: ((bonus: GensBonus) => void) | undefined;
export function listenGensBonus(listener: (bonus: GensBonus) => void) { onGensBonus = listener; }
const gensWarBoard = moduleRequest<{ id: number; gensWar: GensWarBoard }>('Gens war', r => typeof r.gensWar?.week === 'object');
export async function gensWar(): Promise<GensWarBoard> {
  return (await gensWarBoard.request({ op: 'gensWar' })).gensWar;
}
const monsters = moduleRequest<{ id: number; target: MonsterHealth | null }>('Monster health', r => 'target' in r);
const power = moduleRequest<{ id: number; cp: number | null }>('Combat power', r => r.cp === null || Number.isFinite(r.cp));

/** The mini game the character is in (`HuntingPanel.MiniGameStatus`): seconds until the start or the end, the wave, the Devil Square scores. */
export type MiniGameStatus = {
  type: number;
  state: string;
  startsIn: number | null;
  endsIn: number | null;
  wave: number;
  waves: number;
  score: number | null;
  scores: { name: string; score: number; rank: number }[] | null;
};
/** One of the server's own hunting spots (`HuntingSpots`): the center of its area and the monster's level. */
export type HuntingSpot = { map: number; x: number; y: number; monster: number; name: string; level: number };
export type HuntingSpotList = { maps: Record<string, string>; spots: HuntingSpot[] };
const spots = moduleRequest<{ id: number; spots: HuntingSpotList }>('Hunting spots', r => Array.isArray(r.spots?.spots));
const spotRoutes = moduleRequest<{ id: number; ok: boolean; warp: number | null }>('Hunting spot route', r => typeof r.ok === 'boolean');
export async function huntingSpots(): Promise<HuntingSpotList> {
  return (await spots.request({ op: 'spots' })).spots;
}
/** The Move entry to the spot's map (null when the hero is on it already), or null when nothing reaches it. */
export async function huntingSpotRoute(spot: HuntingSpot): Promise<{ warp: number | null } | null> {
  const reply = await spotRoutes.request({ op: 'spotRoute', map: spot.map, x: spot.x, y: spot.y });
  return reply.ok ? { warp: reply.warp } : null;
}
/** The character's starred Spots rows ("map/x/y") and Move rows (the entry's index), kept by the server per character. */
export type FavoriteKind = 'spot' | 'warp';
export type FavoriteLists = Record<FavoriteKind, string[]>;
const favorites = moduleRequest<{ id: number; favorites: FavoriteLists }>('Favorites',
  r => Array.isArray(r.favorites?.spot) && Array.isArray(r.favorites?.warp));
export async function characterFavorites(): Promise<FavoriteLists> {
  return (await favorites.request({ op: 'favorites' })).favorites;
}
/** Stars or unstars one row; the answer is the character's lists after the change. */
export async function setCharacterFavorite(kind: FavoriteKind, key: string, on: boolean): Promise<FavoriteLists> {
  return (await favorites.request({ op: 'favorite', kind, key, on })).favorites;
}
const miniGame = moduleRequest<{ id: number; game: MiniGameStatus | null }>('Mini game', r => 'game' in r);

/**
 * The infinite tower: the window's data from its NPC (`inside` false), or the visit's state (`openmu/plugins/GameLogic/Hunting/Tower`).
 * The solo tower's entrance carries the party tower's in `party`: each tower has its own floors.
 */
export type TowerEntrance = { inside: false; best: number; floor: number; level: number; boss: boolean; monsters: number; seconds: number; wcoin: number; /** The account already got the WCoin of this floor. */ paid: boolean; items: TowerItem[]; party?: TowerEntrance | null };
/** The rooms of the tower map, one picked at random for each floor after the first. */
export type TowerRoom = 'hall' | 'swamp' | 'maze' | 'traps' | 'cross' | 'swampTraps';
export type TowerItem = { group: number; number: number; level: number };
export type TowerVisit = {
  inside: true;
  /** The party tower; `members` are the players still in the visit. */
  party?: boolean;
  members?: number;
  room?: TowerRoom;
  floor: number;
  phase: 'entrance' | 'fight' | 'cleared' | 'lost';
  level: number;
  boss: boolean;
  remaining: number;
  seconds: number;
  reward: { wCoin: number; items: TowerItem[] } | null;
};
export type TowerState = TowerEntrance | TowerVisit;
const towerEntry = moduleRequest<{ id: number; refusal: string | null }>('Tower', r => 'refusal' in r);
/** Asks to enter the solo or, as the party leader, the party tower; the answer is null or why the hero can't. */
export async function enterTowerRequest(party = false): Promise<string | null> {
  return (await towerEntry.request({ op: 'towerEnter', party })).refusal;
}
let onTower: ((state: TowerState) => void) | undefined;
/** The server sends the tower's state by itself; the events module listens. */
export function listenTower(listener: (state: TowerState) => void) { onTower = listener; }

/** The Coliseum window: the open challenges, the fights now and the rules (`openmu/plugins/GameLogic/Hunting/Coliseum`). */
export type ColiseumChallenge = { id: number; name: string; target: string | null; stake: number; mine: boolean; forMe: boolean; seconds: number };
export type ColiseumLiveFight = {
  id: number;
  first: string;
  second: string;
  wins: number[];
  stake: number;
  spectators: number;
  betsOpen: boolean;
  pool: number[];
  /** The hero fights in it, and can't bet on it. */
  mine: boolean;
  /** The hero's own bet on it. */
  bet: { side: number; amount: number } | null;
};
export type ColiseumBoard = {
  challenges: ColiseumChallenge[];
  fights: ColiseumLiveFight[];
  wcoin: number;
  maxStake: number;
  maxBet: number;
  rounds: number;
  minutes: number;
  /** How long a challenge waits for someone to take it. */
  waitSeconds: number;
  /** The wait between the accepted challenge and the first round, for the spectators. */
  startSeconds: number;
};
/** A fight as one fighter sees it: `wins` is [own, enemy's]. */
export type ColiseumFight = {
  phase: 'arrival' | 'countdown' | 'fight' | 'round' | 'ended';
  round: number;
  rounds: number;
  enemy: string;
  enemyId: number;
  wins: [number, number];
  seconds: number;
  countdown: number;
  stake: number;
  result: 'win' | 'loss' | 'draw' | null;
  prize: number;
};
/** A fight as a spectator sees it: both fighters, the bets of the spectators and the own one. */
export type ColiseumWatch = {
  id: number;
  phase: ColiseumFight['phase'];
  round: number;
  rounds: number;
  names: [string, string];
  wins: [number, number];
  seconds: number;
  countdown: number;
  stake: number;
  result: 'first' | 'second' | 'draw' | null;
  betsOpen: boolean;
  maxBet: number;
  wcoin: number;
  pool: [number, number];
  bet: { side: number; amount: number } | null;
  payout: number;
};
/**
 * A line for the whole server: a challenge opened, a fight started, or its result (`name` is the winner).
 * `bet` goes only to who bet from the window: `name` and `target` are the fighters, `stake` the bet, `payout` what came back.
 */
export type ColiseumNotice = {
  kind: 'open' | 'start' | 'result' | 'bet';
  id?: number;
  name: string;
  target: string | null;
  stake: number;
  seconds?: number;
  wins?: number[];
  draw?: boolean;
  payout?: number;
};
export type ColiseumState = { board?: ColiseumBoard; fight?: ColiseumFight; watch?: ColiseumWatch | null; notice?: ColiseumNotice; refusal?: string };
export type ColiseumCommand =
  | { op: 'coliseum' }
  | { op: 'coliseumOpen'; stake: number; name?: string }
  | { op: 'coliseumCancel' }
  | { op: 'coliseumAccept'; challenge: number }
  | { op: 'coliseumWatch'; challenge: number };
const coliseumRequests = moduleRequest<{ id: number; refusal: string | null; board: ColiseumBoard }>('Coliseum', r => Array.isArray(r.board?.challenges));
/** The board after the command, and why it was refused (null when it went through). */
export function coliseumRequest(command: ColiseumCommand) {
  return coliseumRequests.request(command);
}
const coliseumBets = moduleRequest<{ id: number; refusal: string | null; bet: true }>('Coliseum bet', r => r.bet === true);
/** A bet on a fighter (side 0 or 1) of a fight, or a spectator's way back to town; null when it went through. */
export async function coliseumBetRequest(command: { op: 'coliseumBet'; challenge: number; side: number; stake: number } | { op: 'coliseumLeave' }): Promise<string | null> {
  return (await coliseumBets.request(command)).refusal;
}
let onColiseum: ((state: ColiseumState) => void) | undefined;
export function listenColiseum(listener: (state: ColiseumState) => void) { onColiseum = listener; }

/** Moss's casino (`openmu/plugins/GameLogic/Hunting/Casino`): a prize of the table and its chance in percent. */
export type CasinoPrizeKind = 'Item' | 'Jewel' | 'WCoin' | 'WeakExcellent' | 'EndgameExcellent' | 'Bundle' | 'SocketExcellent';
export type CasinoPrizeLine = { kind: CasinoPrizeKind; group: number; number: number; level: number; amount: number; chance: number };
/** The window Moss opens: the cost of a spin, the account's WCoin and the table; the Excellent lines carry an item of the hero's class. */
export type CasinoState = { cost: number; wcoin: number; characterClass?: number; batches?: number[]; prizes: CasinoPrizeLine[] };
/** What a spin gave: the item (its excellent options counted) or the WCoin. */
export type CasinoPrize = { kind: CasinoPrizeKind; group: number; number: number; level: number; excellent: number; luck?: boolean; sockets?: number; amount: number };
/** `prizes` holds every spin of a batch; `stopped` says why a batch ended early (`inventory`, `wcoin`). */
export type CasinoSpin = { refusal: string | null; wcoin?: number; prize?: CasinoPrize; prizes?: CasinoPrize[]; stopped?: string | null };
const casinoSpins = moduleRequest<{ id: number; casino: CasinoSpin }>('Casino', r => typeof r.casino === 'object' && r.casino !== null && 'refusal' in r.casino);
/** One spin at Moss, or a batch of them; the answer has the prizes, or why it was refused. */
export async function casinoSpinRequest(count = 1): Promise<CasinoSpin> {
  return (await casinoSpins.request({ op: 'casinoSpin', count })).casino;
}
let onCasino: ((state: CasinoState) => void) | undefined;
export function listenCasino(listener: (state: CasinoState) => void) { onCasino = listener; }

/** The Jogo do Bicho (`openmu/plugins/GameLogic/Hunting/Bicho`): bets on one of 25 animals (1 to 25), a number of 00 to 99 drawn a day. */
export type BichoBet = { character: string; animal: number; amount: number };
export type BichoWinner = { character: string; amount: number; prize: number };
export type BichoDraw = { day: string; hour?: number; number: number; animal: number; staked: number; paid: number; winners: BichoWinner[] };
/**
 * The Bicheiro's window: whether bets are open and the seconds until the draw (or until they open again a minute after
 * it), the draw hours (four a day), the pay and limits, the 25 animals as monster numbers, the account's bets on the next
 * draw, what it bet that day and the last draws.
 */
export type BichoState = {
  open: boolean; seconds: number; drawHours: number[]; nextHour: number | null; minimum: number; dailyLimit: number; pay: number;
  animals: number[]; wcoin: number; spent: number; bets: BichoBet[]; draws: BichoDraw[];
};
/** A day's number, told to everyone: the prize is what the hero's account won on it. */
export type BichoDrawNotice = { day: string; hour?: number; number: number; animal: number; monster: number; winners: number; prize: number };
export type BichoBetAnswer = { refusal: string | null; state?: BichoState };
const bichoBets = moduleRequest<{ id: number; bichoBet: BichoBetAnswer }>('Bicho', r => typeof r.bichoBet === 'object' && r.bichoBet !== null && 'refusal' in r.bichoBet);
/** A bet on an animal at the Bicheiro; the answer has the window after it, or why it was refused. */
export async function bichoBetRequest(animal: number, amount: number): Promise<BichoBetAnswer> {
  return (await bichoBets.request({ op: 'bichoBet', challenge: animal, stake: amount })).bichoBet;
}
let onBicho: ((state: BichoState) => void) | undefined;
let onBichoDraw: ((draw: BichoDrawNotice) => void) | undefined;
let onBichoClosing: ((minutes: number) => void) | undefined;
export function listenBicho(listener: (state: BichoState) => void, draw: (draw: BichoDrawNotice) => void, closing: (minutes: number) => void) {
  onBicho = listener;
  onBichoDraw = draw;
  onBichoClosing = closing;
}

/**
 * MekkaMU: the WCoin loans of the Clã Bancário (`openmu/plugins/GameLogic/Hunting/Loans`): the rules, the balance and
 * the account's last loans. A loan's state is open (it can be paid back), repaid or expired; its refund is none,
 * pending, approved, done or failed.
 */
export type Loan = {
  id: string; coins: number; cents: number; owed: number; paid: number; created: string; due: string; seconds: number;
  state: 'open' | 'repaid' | 'expired'; refund: 'none' | 'pending' | 'approved' | 'done' | 'failed'; refundCents: number | null; returned: number;
};
export type LoanState = { centsPerCoin: number; minimum: number; maximum: number; interest: number; hours: number; wcoin: number; loans: Loan[] };
/** A loan paid since: its WCoin are in the balance now. */
export type LoanArrived = { coins: number; wcoin: number };
/** A loan whose time ran out: what was paid of it, less the interest's share, is in the balance now. */
export type LoanExpired = { coins: number; returned: number; wcoin: number };
export type LoanPayAnswer = { refusal: string | null; state?: LoanState };
const loanPayments = moduleRequest<{ id: number; loanPay: LoanPayAnswer }>('Loans', r => typeof r.loanPay === 'object' && r.loanPay !== null && 'refusal' in r.loanPay);
/** Pays back part of a loan at the Emissário; the answer has the window after it, or why it was refused. */
export async function loanPayRequest(loan: string, amount: number): Promise<LoanPayAnswer> {
  return (await loanPayments.request({ op: 'loanPay', key: loan, stake: amount })).loanPay;
}
let onLoans: ((state: LoanState) => void) | undefined;
let onLoanArrived: ((loan: LoanArrived) => void) | undefined;
let onLoanExpired: ((loan: LoanExpired) => void) | undefined;
export function listenLoans(listener: (state: LoanState) => void, arrived: (loan: LoanArrived) => void, expired: (loan: LoanExpired) => void) {
  onLoans = listener;
  onLoanArrived = arrived;
  onLoanExpired = expired;
}

/** MekkaMU: the vault tabs of the account (`openmu/plugins/GameLogic/Hunting/Vault`); current is null while the vault is closed. */
export type VaultTabsState = { owned: number; maximum: number; current: number | null };
const vaultTabRequests = moduleRequest<{ id: number; vaultTabs: VaultTabsState; refusal?: string | null }>('Vault tabs', r => typeof r.vaultTabs?.owned === 'number');
/** The account's vault tabs. */
export async function vaultTabsRequest(): Promise<VaultTabsState> {
  return (await vaultTabRequests.request({ op: 'vaultTabs' })).vaultTabs;
}
/** Shows another tab in the open vault (0 = the main one); the answer has the tabs after it. */
export async function vaultTabRequest(tab: number): Promise<{ vaultTabs: VaultTabsState; refusal?: string | null }> {
  return vaultTabRequests.request({ op: 'vaultTab', count: tab });
}

/** MekkaMU: Group jewels (`openmu/plugins/GameLogic/Hunting/JewelGrouping.cs`), at Lahap for the bag or in the open vault. */
export type JewelGroupAnswer = { refusal: string | null; packs?: number; fee?: number };
const jewelGroups = moduleRequest<{ id: number; jewelGroup: JewelGroupAnswer }>('Jewel group', r => typeof r.jewelGroup === 'object' && r.jewelGroup !== null && 'refusal' in r.jewelGroup);
/** Joins the jewels and packs of the bag or the vault into the fewest packs; the answer says how many, or why not. */
export async function jewelGroupRequest(where: 'bag' | 'vault'): Promise<JewelGroupAnswer> {
  return (await jewelGroups.request({ op: 'jewelGroup', kind: where })).jewelGroup;
}

/** MekkaMU: Lahap's talisman stacks (`openmu/plugins/GameLogic/Hunting/TalismanStacks.cs`): 10 loose make a stack, a stack goes loose. */
export type TalismanAnswer = { refusal: string | null };
const talismanRequests = moduleRequest<{ id: number; talisman: TalismanAnswer }>('Talisman stack', r => typeof r.talisman === 'object' && r.talisman !== null && 'refusal' in r.talisman);
/** `combine` 10 loose talismans of item number `count` (group 14), or `undo` the stack in bag slot `count`. */
export async function talismanRequest(kind: 'combine' | 'undo', count: number): Promise<TalismanAnswer> {
  return (await talismanRequests.request({ op: 'talisman', kind, count })).talisman;
}

/** MekkaMU: the wardrobe (`openmu/plugins/GameLogic/Hunting/Dyes`): the account's dyes and the hero's choice. */
export type Wardrobe = { owned: number[]; wing: number; cape: number; armor?: number; weapon?: number };
export type DyeChanged = { name: string; wing: number; cape: number; armor?: number; weapon?: number };
const wardrobeRequests = moduleRequest<{ id: number; dyes?: Wardrobe; dye?: { refusal: string | null; dyes?: Wardrobe } }>('Wardrobe', r => !!r.dyes || !!r.dye);
/** The hero's wardrobe. */
export async function wardrobeRequest(): Promise<Wardrobe> {
  const reply = await wardrobeRequests.request({ op: 'dyes' });
  return reply.dyes ?? { owned: [], wing: 0, cape: 0, armor: 0, weapon: 0 };
}
/** Puts a dye on the hero's wings or cape (0 takes it off); the answer has why it was refused (null when it went through). */
export async function dyeRequest(part: 'wing' | 'cape' | 'all' | 'armor' | 'weapon', dye: number): Promise<{ refusal: string | null; dyes?: Wardrobe }> {
  const reply = await wardrobeRequests.request({ op: 'dye', kind: part, count: dye });
  return reply.dye ?? { refusal: 'failed' };
}
let onDyeChanged: ((change: DyeChanged) => void) | undefined;
export function listenDyes(listener: (change: DyeChanged) => void) { onDyeChanged = listener; }

function readTower(bytes: Uint8Array) {
  let packet: { tower?: TowerState; coliseum?: ColiseumState; casino?: CasinoState; bicho?: BichoState; bichoDraw?: BichoDrawNotice; bichoClosing?: { minutes: number }; dyeChanged?: DyeChanged; loans?: LoanState; loanArrived?: LoanArrived; loanExpired?: LoanExpired; gensBonus?: GensBonus };
  try { packet = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
  if (packet?.tower && Number.isInteger(packet.tower.floor)) onTower?.(packet.tower);
  if (packet?.coliseum && typeof packet.coliseum === 'object') onColiseum?.(packet.coliseum);
  // The window's table has the cost; a spin's answer (which has its own prizes) is a request reply.
  if (packet?.casino && typeof packet.casino.cost === 'number' && Array.isArray(packet.casino.prizes)) onCasino?.(packet.casino);
  if (packet?.bicho && Array.isArray(packet.bicho.animals)) onBicho?.(packet.bicho);
  if (packet?.bichoDraw && Number.isInteger(packet.bichoDraw.number)) onBichoDraw?.(packet.bichoDraw);
  if (packet?.bichoClosing && Number.isInteger(packet.bichoClosing.minutes)) onBichoClosing?.(packet.bichoClosing.minutes);
  if (packet?.dyeChanged && typeof packet.dyeChanged.name === 'string') onDyeChanged?.(packet.dyeChanged);
  if (packet?.loans && Array.isArray(packet.loans.loans)) onLoans?.(packet.loans);
  if (packet?.loanArrived && Number.isInteger(packet.loanArrived.coins)) onLoanArrived?.(packet.loanArrived);
  if (packet?.loanExpired && Number.isInteger(packet.loanExpired.returned)) onLoanExpired?.(packet.loanExpired);
  if (packet?.gensBonus && Number.isInteger(packet.gensBonus.gens)) onGensBonus?.(packet.gensBonus);
}

/** A star's prize: WCoin for the account and items as [group, number, level, count]. */
export type AchievementPrize = { wcoin: number; items: [number, number, number, number][] };
/** A title and the bonus it gives while shown: experience and Zen in percent, the rest in points. */
export type AchievementTitleBonus = { id: string; experience: number; zen: number; attack: number; defense: number; health: number; mana: number };
/**
 * One achievement (`AchievementBoard` in openmu/plugins): `amount` against the `goals` of its stars, the stars it
 * reached and took. A Spots monster's has `monster`, `map`, `tier` (0 weak, 1 medium, 2 advanced) and its `name`.
 */
export type Achievement = {
  id: string;
  kind: string;
  amount: number;
  goals: number[];
  stars: number;
  claimed: number[];
  prizes: AchievementPrize[];
  title: AchievementTitleBonus | null;
  monster: number | null;
  map: number | null;
  tier: number | null;
  name: string | null;
};
/** The achievements of the character, the achievement whose title it shows, and the map names of the Spots monsters. */
export type AchievementBoard = { achievements: Achievement[]; title: string | null; maps: Record<string, string> };
/** Why a claim or a title was refused: unknown, locked or claimed. */
export type AchievementRefusal = 'unknown' | 'locked' | 'claimed';
const achievements = moduleRequest<{ id: number; achievements: AchievementBoard; refusal?: AchievementRefusal | null }>('Achievements',
  r => Array.isArray(r.achievements?.achievements));
export async function achievementBoard(): Promise<AchievementBoard> {
  return (await achievements.request({ op: 'achievements' })).achievements;
}
/** Takes the prize of a star; the board comes back with the refusal, if any. */
export async function claimAchievement(achievement: string, star: number) {
  const reply = await achievements.request({ op: 'achievementClaim', achievement, star });
  return { board: reply.achievements, refusal: reply.refusal ?? null };
}
/** Shows the title of an achievement, or none with an empty id. */
export async function showAchievementTitle(achievement: string) {
  const reply = await achievements.request({ op: 'achievementTitle', achievement });
  return { board: reply.achievements, refusal: reply.refusal ?? null };
}
/** The title another character shows: its id, and the monster's number for a Spots monster title. */
export type ShownTitle = { title: string; monster: number | null };
const titles = moduleRequest<{ id: number; titles: Record<string, ShownTitle>; gens?: Record<string, 1 | 2>; dyes?: Record<string, number[]> }>('Titles', r => !!r.titles && typeof r.titles === 'object');
/**
 * The titles of the named online characters which show one, the gens of those in one and the dyes [wing, cape] of
 * those which wear one (at most 8 names a request).
 */
export async function characterTitles(names: readonly string[]): Promise<{ titles: Record<string, ShownTitle>; gens: Record<string, 1 | 2>; dyes: Record<string, number[]> }> {
  const reply = await titles.request({ op: 'titles', names: names.slice(0, 8) });
  return { titles: reply.titles, gens: reply.gens ?? {}, dyes: reply.dyes ?? {} };
}
export function installHunting(api?: InProcessApi) { achievements.install(api); gensWarBoard.install(api); titles.install(api); towerEntry.install(api); coliseumRequests.install(api); coliseumBets.install(api); casinoSpins.install(api); bichoBets.install(api); loanPayments.install(api); vaultTabRequests.install(api); jewelGroups.install(api); talismanRequests.install(api); wardrobeRequests.install(api); api?.onPacket(readTower); rewards.install(api); monsters.install(api); ranking.install(api); power.install(api); miniGame.install(api); spots.install(api); spotRoutes.install(api); favorites.install(api); }
export async function miniGameStatus(): Promise<MiniGameStatus | null> {
  return (await miniGame.request({ op: 'miniGame' })).game;
}
export async function characterCombatPower() {
  return (await power.request({ op: 'combatPower' })).cp;
}

export function formatCombatPower(value: number | null | undefined, language: string) {
  return value == null ? '–' : Math.trunc(value).toLocaleString(language);
}
export async function playRewards(milestone = 0, gem?: Gem) {
  return (await rewards.request({ op: 'rewards', milestone, gem })).rewards;
}
export async function targetHealth(target: number) {
  return (await monsters.request({ op: 'target', target })).target;
}
