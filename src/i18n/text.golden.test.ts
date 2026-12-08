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

    expect(KEYS.length).toBe(2966);
    expect(hashes).toEqual({
      en: '2d8c6d10d40fcd99',
      bg: 'e8aeb0de5d937b13',
      zh: '46d22aa5366b8ca9',
      fr: '94ccb9007cb4518c',
      de: '8aa71c517238ffff',
      it: '30a4c06c6e680b19',
      ja: '85bd683cc1f16ab2',
      ko: '5ec96ed88fb5ffa6',
      pl: '07bdcf7409526df7',
      pt: '6a25866c16cc992a',
      ro: '96ef1d9157be04de',
      ru: '76694a9df1e5dde4',
      es: '1cab163f5c85f1e1',
      th: 'e4dcdf44131412e8',
      vi: '8d0a29077f750f86',
      ar: '32ef5ef146297cd6',
      bn: 'a1ce01e96c6a2105',
      ca: '88da00dc5dc12dba',
      cs: 'ac1f8201dda8b51a',
      el: 'a97804085540721b',
      eu: 'f982c3e7f0038973',
      fa: '192b717f5093eee0',
      fil: 'b45ae47d31e8fc6b',
      hi: '4e37232ab0016abf',
      hu: 'f19bd942dd1ff59a',
      id: '117ea949546a7aa4',
      'sr-Latn': 'cd1ae5d535d730fd',
      tr: '74fbb9060229c600',
      uk: '10345a76ff007d4b',
      ur: '4d4dfaae96350741',
      'zh-Hant': '026efc7164289392',
    });
  });
});
