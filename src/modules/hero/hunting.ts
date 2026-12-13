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
export type KillBoard = 'pk' | 'boss' | 'tower';
const KILL_BOARD_OPS: Record<KillBoard, string> = { pk: 'pkRanking', boss: 'bossRanking', tower: 'towerRanking' };
export type RankedKiller = { name: string; classNumber: CharacterClassNumber; score: number; kills: number; position: number };
export type KillLeaderboard = { ranking: RankedKiller[]; own: { overall: number; score: number; kills: number } | null };
/** PK kills that raised the PK level, or boss points of the top damage dealer (`mu_plugins.pk_leaderboard` / `boss_leaderboard`), all time or this week (from Monday). The tower board's score is the highest floor (`tower_leaderboard`), without a week. */
export async function killRanking(board: KillBoard, weekly = false): Promise<KillLeaderboard> {
  const result = await ranking.request({ op: KILL_BOARD_OPS[board], weekly }) as unknown as KillLeaderboard;
  return { ranking: result.ranking, own: result.own ?? null };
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

/** The infinite tower: the window's data from its NPC (`inside` false), or the visit's state (`openmu/plugins/GameLogic/Hunting/Tower`). */
export type TowerEntrance = { inside: false; best: number; floor: number; level: number; boss: boolean; monsters: number; seconds: number; wcoin: number; /** The account already got the WCoin of this floor. */ paid: boolean; items: TowerItem[] };
export type TowerItem = { group: number; number: number; level: number };
export type TowerVisit = {
  inside: true;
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
/** Asks to enter; the answer is null or why the hero can't. */
export async function enterTowerRequest(): Promise<string | null> {
  return (await towerEntry.request({ op: 'towerEnter' })).refusal;
}
let onTower: ((state: TowerState) => void) | undefined;
/** The server sends the tower's state by itself; the events module listens. */
export function listenTower(listener: (state: TowerState) => void) { onTower = listener; }
function readTower(bytes: Uint8Array) {
  let packet: { tower?: TowerState };
  try { packet = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
  if (packet?.tower && Number.isInteger(packet.tower.floor)) onTower?.(packet.tower);
}

export function installHunting(api?: InProcessApi) { towerEntry.install(api); api?.onPacket(readTower); rewards.install(api); monsters.install(api); ranking.install(api); power.install(api); miniGame.install(api); spots.install(api); spotRoutes.install(api); favorites.install(api); }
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
