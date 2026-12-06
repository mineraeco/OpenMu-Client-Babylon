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

    expect(KEYS.length).toBe(2795);
    expect(hashes).toEqual({
      en: '88f9ec82d28107d3',
      bg: '0466c811ea4489e6',
      zh: '5a4fc10c1731b3d8',
      fr: 'd13547bbfa0f1ead',
      de: '6b532491578822b4',
      it: '9639f6a655666304',
      ja: 'dabd386bd9a126a9',
      ko: 'f6fa91f917a08906',
      pl: '69684c7254b54fd1',
      pt: '3c3a9ab803ebb1d5',
      ro: '5059cf3f93a39cec',
      ru: '7df900db67b84b36',
      es: 'bfced2427fb82805',
      th: '03cf48991dbc5b2b',
      vi: '6093ed7b659452c3',
      ar: 'c84a689171685e9a',
      bn: '976d95ae667b6cbf',
      ca: 'b1c443940e9b1455',
      cs: 'f480e8041785abda',
      el: '8f3db1f228e43a35',
      eu: 'b89daa82eb42a889',
      fa: '1e3d84f863354d08',
      fil: 'e4cef2b30cba1aba',
      hi: 'f55d118bc3492acc',
      hu: '258e71cadc64cf50',
      id: '40db2aeb3e2d4672',
      'sr-Latn': 'f4e1479095b57e29',
      tr: '2e48441e3bf13ee9',
      uk: 'f4c21515590d9e54',
      ur: '7951d0a5dd17dd92',
      'zh-Hant': '58e0b31bd7b0df17',
    });
  });
});
