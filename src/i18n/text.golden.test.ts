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

    expect(KEYS.length).toBe(3532);
    expect(hashes).toEqual({
      en: '7e58d2502dd55b64',
      bg: '8a45689424c05610',
      zh: 'c10932f918c01b0e',
      fr: '3f0d1dc74a728532',
      de: '7b1b2ad4b205ee78',
      it: '9f707455e9be9c84',
      ja: '9b394a3e9876fe13',
      ko: '41ffe3f5417700eb',
      pl: 'acc100db8207d72d',
      pt: '051303dbfa5bdcfe',
      ro: 'd062ee82bbafd917',
      ru: 'b63eb3022e67ca8f',
      es: '86fd55685942f653',
      th: '23d61b4a924d969b',
      vi: 'a2dfb42fc9cc7b7b',
      ar: '91cbcb892aeb263f',
      bn: '1bbfab8736343ef1',
      ca: 'bff15e2e20668e55',
      cs: '93f748ebbcf7abb1',
      el: '6a10e931844b2b0c',
      eu: '2a6475173f6efc72',
      fa: 'e2a36fabfda9f6cd',
      fil: 'da4acce1f97e0008',
      hi: '27211b50116b067a',
      hu: '4a68d00b02e2e0f0',
      id: '0275343da373230a',
      'sr-Latn': 'f4e369a4398a5905',
      tr: '1a9dfba33251310f',
      uk: 'd704be4671716983',
      ur: 'db6a2c0ec5bcf6a5',
      'zh-Hant': '7e285a39df443fd1',
    });
  });
});
