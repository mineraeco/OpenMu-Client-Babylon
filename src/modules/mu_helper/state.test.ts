import { describe, expect, it, vi } from 'vitest';
import { runInAction } from 'mobx';

vi.stubGlobal('location', { search: '', hostname: 'localhost', href: 'http://localhost/offline' });
const { MuHelper } = await import('./state');
const { Session } = await import('../session');

describe('MuHelper.toggleMuHelper', () => {
  it('starts nothing while the mu_helper module is off', () => {
    // No test installs the modules, so mu_helper is off here, as on a 0.97d client.
    runInAction(() => {
      Session.isOffline = true;
    });

    MuHelper.toggleMuHelper();

    expect(MuHelper.active).toBe(false);
  });
});

describe('extra items past the 14 characters the blob keeps', () => {
  it('keeps the whole text, per character, only while the player has the item filters on', async () => {
    const { MuHelperState, saveMuHelperConfig } = await import('./state');
    const { GameOptions } = await import('@/controllers/settings');
    const { Hero } = await import('../hero');
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
      removeItem: (k: string) => void saved.delete(k),
    });
    runInAction(() => {
      Session.isOffline = true;
      Hero.name = 'Hero';
    });
    const entry = 'Guardian Shield +Luck +Opt 12';

    for (const filters of [false, true]) {
      GameOptions.helperItemFilters = filters;
      runInAction(() => {
        MuHelperState.draft.extraItems = [entry];
      });
      saveMuHelperConfig();
      expect(MuHelperState.config.extraItems).toEqual([filters ? entry : entry.slice(0, 14)]);
    }

    GameOptions.helperItemFilters = false;
    vi.unstubAllGlobals();
  });
});

describe('world-specific helper settings', () => {
  it('reloads the manifest if the saved filters arrive before the world settings', async () => {
    const { receiveLegacyConfig, installHelperPackets } = await import('./state');
    const manifest = await import('../servers/serverManifest');
    const setting = vi.spyOn(manifest, 'serverSetting').mockReturnValue(false);
    const load = vi.spyOn(manifest, 'loadServerManifest').mockResolvedValue({ ...manifest.ORIGINAL_SETTINGS, offlineHunt: true });
    const send = vi.fn();
    try {
      installHelperPackets({ sendPacket: send, onPacket: vi.fn() } as unknown as import('../_api/host').InProcessApi);
      const prefix = new Uint8Array(257);
      prefix[29] = 32;
      await receiveLegacyConfig(prefix);
      expect(load).toHaveBeenCalledOnce();
      expect(send).toHaveBeenCalledWith(new Uint8Array());
    } finally {
      installHelperPackets();
      setting.mockRestore();
      load.mockRestore();
    }
  });
});

describe('offline hunt handoff', () => {
  it('waits for the matching settings echo before handing the character to the game server', async () => {
    const { MuHelperState, startOfflineHunt } = await import('./state');
    const { defaultMuHelperConfig, encodeMuHelperConfig } = await import('./config');
    const { Social } = await import('../social/social');
    const manifest = await import('../servers/serverManifest');
    const allow = vi.spyOn(manifest, 'serverSetting').mockImplementation(key => key === 'offlineHunt');
    const send = vi.spyOn(Session, 'sendToGS').mockImplementation(() => {});
    const chat = vi.spyOn(Social, 'sendChat').mockReturnValue(true);
    try {
      runInAction(() => {
        Session.isOffline = false;
        MuHelper.active = true;
        MuHelperState.draft = defaultMuHelperConfig();
        MuHelperState.draft.fallbackBasicAttack = true;
      });
      const handoff = startOfflineHunt();
      expect(send).toHaveBeenCalledOnce();
      MuHelper.setMuHelperConfig(encodeMuHelperConfig(defaultMuHelperConfig()));
      await Promise.resolve();
      expect(chat).not.toHaveBeenCalled();
      MuHelper.setMuHelperConfig(encodeMuHelperConfig(MuHelperState.draft));
      await handoff;
      expect(chat).toHaveBeenCalledTimes(1);
      expect(chat).toHaveBeenCalledWith('/offlevel');
    } finally {
      MuHelper.stop();
      chat.mockRestore();
      send.mockRestore();
      allow.mockRestore();
    }
  });
});

describe('MU Helper session totals', () => {
  it('shows credited XP in the last minute, including partial first minutes and idle time', () => {
    vi.useFakeTimers();
    try {
      const start = Date.UTC(2026, 11, 3);
      vi.setSystemTime(start);
      MuHelper.setMuHelperStatus(true, 0);
      MuHelper.addExperience(65_535);
      MuHelper.addExperience(14_465);
      expect(MuHelper.experienceLastMinute(start + 1000)).toBe(80_000);
      vi.setSystemTime(start + 10_000);
      MuHelper.addExperience(120_000);
      expect(MuHelper.experienceLastMinute(start + 59_000)).toBe(200_000);
      expect(MuHelper.experienceLastMinute(start + 60_000)).toBe(120_000);
      expect(MuHelper.experienceLastMinute(start + 70_000)).toBe(0);
      MuHelper.setMuHelperStatus(false, 0);
      MuHelper.addExperience(500);
      MuHelper.setMuHelperStatus(true, 0);
      expect(MuHelper.experienceLastMinute(Date.now())).toBe(0);
    } finally {
      MuHelper.resetCharacter();
      vi.useRealTimers();
    }
  });

  it('counts only the current hunt and keeps its totals across status updates', () => {
    MuHelper.setMuHelperStatus(true, 0);
    MuHelper.addExperience(120);
    MuHelper.addDamage(90);
    MuHelper.addKill();
    MuHelper.setMuHelperStatus(true, 0);
    expect([MuHelper.xp, MuHelper.damage, MuHelper.kills]).toEqual([120, 90, 1]);
    MuHelper.setMuHelperStatus(false, 0);
    MuHelper.addKill();
    expect(MuHelper.kills).toBe(1);
    MuHelper.setMuHelperStatus(true, 0);
    expect([MuHelper.xp, MuHelper.damage, MuHelper.kills]).toEqual([0, 0, 0]);
    MuHelper.setMuHelperStatus(false, 0);
  });

  it('shows the DPS of hits by hand while the helper is off, until 10 seconds after the last hit', () => {
    MuHelper.resetCharacter();
    const t0 = 1_000_000;
    MuHelper.addDamage(100, t0);
    MuHelper.addDamage(300, t0 + 2000);
    expect(MuHelper.damage).toBe(0);
    expect(MuHelper.manualDps(t0 + 4000)).toBe(100);
    expect(MuHelper.manualDps(t0 + 11_000)).toBe(30);
    expect(MuHelper.manualDps(t0 + 12_001)).toBeNull();
    MuHelper.setMuHelperStatus(true, 0);
    expect(MuHelper.manualDps(t0 + 3000)).toBeNull();
    MuHelper.setMuHelperStatus(false, 0);
    MuHelper.resetCharacter();
  });
});
