import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { gameVersion } from '@/version';
import type { ItemHotkeys } from '@/version/contract';

vi.stubGlobal('location', { search: '', hostname: 'localhost', href: 'http://localhost/' });
const { BottomBar } = await import('.');
const manifest = await import('@/modules/servers/serverManifest');

const features = gameVersion.features as { itemHotkeys: ItemHotkeys };
const itemHotkeys = features.itemHotkeys;

const beltSlots = () => renderToStaticMarkup(<BottomBar />).split('consumable-item').length - 1;

describe('the bottom bar belt', () => {
  afterEach(() => {
    features.itemHotkeys = itemHotkeys;
  });

  it('draws the four Q/W/E/R slots on Season 6', () => {
    expect(beltSlots()).toBe(4);
  });

  it('keeps the belt and exposes the five window controls in the community bar', () => {
    const setting = vi.spyOn(manifest, 'serverSetting').mockReturnValue(true);
    try {
      const html = renderToStaticMarkup(<BottomBar />);
      expect(html).toContain('community-bottom-bar');
      expect(html.match(/aria-pressed=/g)).toHaveLength(5);
      expect(html.match(/class="consumable-item/g)).toHaveLength(4);
      expect(html).not.toContain('class="frame-piece"');
    } finally {
      setting.mockRestore();
    }
  });

  it('draws only the slots the version has', () => {
    // 0.97d: Q, W and E.
    features.itemHotkeys = { slots: 3, bindable: false };
    expect(beltSlots()).toBe(3);
  });

  it('draws no belt for a version without one', () => {
    features.itemHotkeys = { slots: 0, bindable: false };
    expect(beltSlots()).toBe(0);
  });
});
