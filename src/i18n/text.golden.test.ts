import { createHash } from 'crypto';
import { describe, expect, it } from 'vitest';
import { EN_TEXT, i18n, t, type TextKey } from './index';

/**
 * Pins what `t(key)` returns for every key in every language, switching the
 * language through the engine, plus each language's selector metadata. Moving
 * text between files must leave every hash as it is.
 */

const KEYS = (Object.keys(EN_TEXT) as TextKey[]).sort();

function languageHash(code: string): string {
  i18n.setLanguage(code);
  expect(i18n.language).toBe(code);

  const layer = i18n.current;
  const pack = layer.dataPack;
  const hash = createHash('sha256');
  hash.update(
    JSON.stringify([
      layer.name, layer.code, layer.aliases ?? [], layer.label, layer.region, layer.font ?? '',
      pack ? [pack.folder, pack.suffix, pack.encoding ?? '', !!pack.repairs, !!pack.itemNames, !!pack.dialogPages] : null,
    ])
  );
  for (const key of KEYS) hash.update(`${key}\t${t(key)}\t${i18n.translated(key)}\n`);
  return hash.digest('hex').slice(0, 16);
}

describe('text golden', () => {
  it('every key reads the same line in every language', () => {
    const was = i18n.language;
    const hashes = Object.fromEntries(i18n.languages.map(l => [l.code, languageHash(l.code)]));
    i18n.setLanguage(was);

    expect(KEYS.length).toBe(3707);
    expect(hashes).toEqual({
      en: '67bded019963bc79',
      bg: 'b08bbf50910e5124',
      zh: '06d9386e5c9b978e',
      fr: '72a7d57366be4e73',
      de: '9cce57d0229307fc',
      it: '679a8c3c489091ef',
      ja: '2de9b97efeab7c71',
      ko: '3ecdb225353bd240',
      pl: '1ae2d86568305b76',
      pt: '0f3f0f97c96eda46',
      ro: '9e98345e373ac571',
      ru: 'a10fa0957c6843d1',
      es: 'e1cb2d17e0192a0c',
      th: '4cbb0bc3d367689a',
      vi: '25781158c66bf4e6',
      ar: '0155a6fe90348b0f',
      bn: '2e2b059ce234c5d2',
      ca: '6b3b0dffe305a41a',
      cs: 'cd9a941ca6b21343',
      el: '531574fdc75f9092',
      eu: '6d14e856f4032f84',
      fa: '39dfbf9cd0475c97',
      fil: 'ca51c219bd805cbe',
      hi: '19c3736de5bc644f',
      hu: 'd833e2f506f187d0',
      id: '4a24913d40a95347',
      'sr-Latn': 'b49d26a5bd1bae97',
      tr: '6c4f8f069042efad',
      uk: 'b3eecd3974f4ad9c',
      ur: '8f6cd6c9d2ade95a',
      'zh-Hant': '796d5f36c07acb14',
    });
  });
});
