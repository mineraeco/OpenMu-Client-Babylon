import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { PlaytimeRewards, type usePlaytimeRewards } from './playtimeRewards';

vi.mock('@/controllers/interface/components/item_icon', () => ({ ItemIcon: () => null }));
vi.mock('@/modules/hero/hunting', () => ({ playRewards: vi.fn() }));

function sampleRewards(): ReturnType<typeof usePlaytimeRewards> {
  return {
    state: { daily: 1800, weekly: 1800, loginDays: 0, loginReady: true, day: '2026-12-03', claimed: [30],
      result: 'status', dailyMultiplier: 4, claimedQuantities: { 30: 2 } },
    busy: false, error: false, delivered: false, today: 30, week: 30, weeklyTarget: 1440, next: 60, weeklyDone: false,
    ready: true, load: vi.fn(), refresh: vi.fn(),
  };
}

it('shows the active daily multiplier, the original quantity claimed and the next quantities', () => {
  const html = renderToStaticMarkup(<PlaytimeRewards rewards={sampleRewards()} />);
  expect(html).toMatch(/<h3 id="play-rewards-title">.*?4×.*?<\/h3>/);
  expect([...html.matchAll(/class="reward-name">(\d+) × /g)].map(m => m[1])).toEqual(['2','4','4','8']);
  // The weekly 200 WCoin, times the VIP multiplier like the daily rewards.
  expect(html).toContain('800 WCoin');
  expect(html).toContain('max="1440"');
});

it.each([[600, false, true], [1439, false, true], [1440, false, false], [1440, true, true]] as const)(
  'shows the weekly claim at %i minutes (claimed %s, disabled %s)',
  (week, weeklyDone, disabled) => {
    const rewards = { ...sampleRewards(), week, weeklyDone };
    const html = renderToStaticMarkup(<PlaytimeRewards rewards={rewards} />);
    const button = html.match(/800 WCoin<\/span><button([^>]*)>/);
    expect(button).not.toBeNull();
    expect(button![1].includes('disabled')).toBe(disabled);
  },
);
