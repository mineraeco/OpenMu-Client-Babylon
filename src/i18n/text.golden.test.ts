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

    expect(KEYS.length).toBe(3651);
    expect(hashes).toEqual({
      en: '7821eb1f1ffba98f',
      bg: 'd786b9acdf96cc00',
      zh: '677727d5aa2032ff',
      fr: '81c8f3dda38d75c3',
      de: '5fba790b1b9eaccd',
      it: '56da2a39eb625e16',
      ja: '8113a5f3dfd156ee',
      ko: 'c25a5c88e79b65dd',
      pl: 'f077b68f322c96df',
      pt: '8294ba03bc6f8911',
      ro: 'e5b21843bc986113',
      ru: '8e420a09e2327f79',
      es: 'bb9e480ab2e5e97f',
      th: '2d8342737d9012a5',
      vi: '96616d573b90e6fa',
      ar: '0b5f41408896848b',
      bn: '16788b0220556954',
      ca: '01b249380442deb1',
      cs: 'bae514b9a4a29d58',
      el: '941fae9e2fe5cfb0',
      eu: 'cc065cdfbeb3d4e3',
      fa: 'b6a86387dead319a',
      fil: 'a0b21982f3794a37',
      hi: 'a7ab3f2853019d27',
      hu: '7b06c44e074952b3',
      id: '794323e8f0156a4f',
      'sr-Latn': '7113673b8b557ebc',
      tr: 'e7254887f052f09d',
      uk: 'ca494127791adf72',
      ur: 'fb58b28c037a7853',
      'zh-Hant': '6d98c3a2c28f8ed3',
    });
  });
});
