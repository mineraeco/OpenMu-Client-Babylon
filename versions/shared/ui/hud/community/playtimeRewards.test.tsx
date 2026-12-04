import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { PlaytimeRewards, type usePlaytimeRewards } from './playtimeRewards';

vi.mock('@/controllers/interface/components/item_icon', () => ({ ItemIcon: () => null }));
vi.mock('@/modules/hero/hunting', () => ({ playRewards: vi.fn() }));

it('shows the active daily multiplier, the original quantity claimed and the next quantities', () => {
  const rewards: ReturnType<typeof usePlaytimeRewards> = {
    state: { daily: 1800, weekly: 1800, loginDays: 0, loginReady: true, day: '2026-12-03', claimed: [30],
      result: 'status', dailyMultiplier: 4, claimedQuantities: { 30: 2 } },
    busy: false, error: false, delivered: false, today: 30, week: 30, next: 60, weeklyDone: false,
    ready: true, load: vi.fn(), refresh: vi.fn(),
  };
  const html = renderToStaticMarkup(<PlaytimeRewards rewards={rewards} />);
  expect(html).toMatch(/<h3 id="play-rewards-title">.*?4×.*?<\/h3>/);
  expect([...html.matchAll(/class="reward-name">(\d+) × /g)].map(m => m[1])).toEqual(['2','4','4','8']);
  expect(html).toContain('200 WCoin');
});
