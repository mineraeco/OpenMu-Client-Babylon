import type { CharacterClassNumber } from '@/core/types';
import { moduleRequest } from '../moduleRequest';
import type { InProcessApi } from '../_api/host';

export type Gem = 'chaos' | 'bless' | 'soul' | 'life';
export type Rewards = { loginDays: number; loginReady: boolean; daily: number; weekly: number; claimed: number[]; result: 'status' | 'locked' | 'delivered' | 'claimed'; day: string; pending?: number };
export type MonsterHealth = { type: number; level: number; hp: number; max: number; boss: boolean };

const rewards = moduleRequest<{ id: number; rewards: Rewards }>('Playtime', r => Array.isArray(r.rewards?.claimed));
export type RankedCharacter = { name: string; classNumber: CharacterClassNumber; level: number; masterLevel: number; resets: number };
export type CharacterLeaderboard = { ranking: RankedCharacter[]; own?: { overall: number; family: number } | null };
const ranking = moduleRequest<CharacterLeaderboard & { id: number }>('Ranking', r => Array.isArray(r.ranking));
export function characterRanking(classes: readonly CharacterClassNumber[] = []): Promise<CharacterLeaderboard> {
  return ranking.request({ op: 'ranking', classes: classes.length ? classes : undefined });
}
const monsters = moduleRequest<{ id: number; target: MonsterHealth | null }>('Monster health', r => 'target' in r);

export function installHunting(api?: InProcessApi) { rewards.install(api); monsters.install(api); ranking.install(api); }
export async function playRewards(milestone = 0, gem?: Gem) {
  return (await rewards.request({ op: 'rewards', milestone, gem })).rewards;
}
export async function targetHealth(target: number) {
  return (await monsters.request({ op: 'target', target })).target;
}
