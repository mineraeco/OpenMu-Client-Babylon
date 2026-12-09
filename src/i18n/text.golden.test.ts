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

    expect(KEYS.length).toBe(3103);
    expect(hashes).toEqual({
      en: '51bb9be28b4ef1dd',
      bg: '3afec09d0ea027e9',
      zh: '05ccd51a0c30b4cb',
      fr: '14d4494677d6c1f5',
      de: '42a2061ee625475b',
      it: '2e21c8c6c55aba48',
      ja: 'fae00c8a00317b7a',
      ko: '5f018d04f7932c60',
      pl: '2c820b73668ab575',
      pt: '20613a76b8326dfe',
      ro: 'a58a222017c4ba38',
      ru: 'e590af5b2e249548',
      es: '2e7e279759a9befc',
      th: '364883b7e32c3b34',
      vi: 'a8b7cde9109c7da2',
      ar: '8cd80dcf3ffa7bf2',
      bn: '718ff3b528143d3d',
      ca: '6ac4c5e5bea4f7a5',
      cs: 'fd5f9a9e9169624f',
      el: '5fbb9c10ffa2993f',
      eu: '48afb40cffadde46',
      fa: '48a98c1f2b7fb814',
      fil: '969689f1ecff5516',
      hi: 'b58067935a9cde5d',
      hu: '9ad0bec930397c6f',
      id: '0d913946d903a9a7',
      'sr-Latn': '23d148e22f16cad9',
      tr: 'b1e0e44d27d25456',
      uk: 'c1b5042b6a45fed3',
      ur: '4ce7fda79916b61d',
      'zh-Hant': '8db5d85b8033f7e2',
    });
  });
});
