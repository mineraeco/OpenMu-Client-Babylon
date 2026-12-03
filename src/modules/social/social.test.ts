import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { ChatLineType } = await import('../chat/chat');
const { Social } = await import('./social');
const { GameOptions, setGameOption } = await import('@/controllers/settings');

describe('the System messages switch', () => {
  it('keeps system notices in the System tab when they are hidden from All', () => {
    const { chatLines, chatFilter, showSystemMessages } = Social;
    try {
      Social.systemMessage('XP +37');
      Social.systemMessage('Picked up Jewel of Bless');
      Social.addChatLine('Elf', 'hello', ChatLineType.Chat);
      setGameOption('chatSystemMessages', false);
      Social.setChatFilter('all');
      expect(Social.visibleChatLines.map(line => line.text)).toContain('hello');
      expect(Social.visibleChatLines.map(line => line.text)).not.toContain('XP +37');
      Social.setChatFilter('system');
      expect(Social.visibleChatLines.map(line => line.text)).toEqual(['XP +37', 'Picked up Jewel of Bless']);
      Social.setChatFilter('all');
      setGameOption('chatSystemMessages', true);
      expect(Social.visibleChatLines.map(line => line.text)).toContain('XP +37');
    } finally {
      Social.chatLines = chatLines;
      setGameOption('chatSystemMessages', showSystemMessages);
      Social.setChatFilter(chatFilter);
    }
  });

  // The chat box's button (`m_bShowSystemMessages`) and Options share one saved setting (ours).
  it('is the saved chatSystemMessages option, on by default as the original', () => {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
      removeItem: (k: string) => void saved.delete(k),
    });

    expect(Social.showSystemMessages).toBe(true);
    Social.toggle('showSystemMessages');
    expect(GameOptions.chatSystemMessages).toBe(false);
    expect(JSON.parse(saved.get('mu_options') ?? '{}').chatSystemMessages).toBe(false);

    setGameOption('chatSystemMessages', true);
    expect(Social.showSystemMessages).toBe(true);
    vi.unstubAllGlobals();
  });
});


describe('community chat history', () => {
  it('keeps early messages on character refresh and clears them when switching characters', async () => {
    const manifest = await import('../servers/serverManifest');
    const setting = vi.spyOn(manifest, 'serverSetting').mockImplementation(key => key === 'communityHud');
    try {
      Social.reset();
      for (let i = 0; i < 250; i++) Social.addChatLine('Elf', String(i), ChatLineType.Chat);
      Social.reset(true);
      expect(Social.chatLines[0].text).toBe('0');
      expect(Social.chatLines.at(-1)?.text).toBe('249');
      Social.reset();
      expect(Social.chatLines).toHaveLength(0);
    } finally {
      setting.mockRestore();
    }
  });
});
