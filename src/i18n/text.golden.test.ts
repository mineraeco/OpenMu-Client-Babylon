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

    expect(KEYS.length).toBe(3627);
    expect(hashes).toEqual({
      en: '30054429c5a3ae7b',
      bg: '5c53daad82d26da8',
      zh: '9f0ca3c474b4aaad',
      fr: '78bc4da54333e973',
      de: '5ce8bf70701a67a2',
      it: '50a816f698f5d8e0',
      ja: 'f2c73bcb5c42650e',
      ko: '56e445d48dd4bb1c',
      pl: '1f0e095fd208e16a',
      pt: 'beb7670a260010fc',
      ro: '7a014d4e6b22f5fe',
      ru: '6d5dbc8566d21709',
      es: '4ca35d15ef39a65a',
      th: 'd6b9bdd260ea60f3',
      vi: 'e3e722a2fff36df4',
      ar: 'd02563d43fff1ce8',
      bn: '02b4f9f091e686fa',
      ca: 'faedcd1b9f5b17d1',
      cs: 'fcef58bf292bfbcb',
      el: 'e26e4ef573532d6d',
      eu: '47905e0b61fbf3f1',
      fa: '0ef5e81d0337c289',
      fil: '2578a9fdb201af69',
      hi: '9296cd087aa4a5b0',
      hu: '7300e6337d13410a',
      id: '589dcbd3584e61f8',
      'sr-Latn': '8a4eb1a4bb80b0fc',
      tr: '596f59ff5903d784',
      uk: '77b069e4b4ddaf91',
      ur: 'd95429a5678e0a62',
      'zh-Hant': 'dad9995472b5b847',
    });
  });
});
