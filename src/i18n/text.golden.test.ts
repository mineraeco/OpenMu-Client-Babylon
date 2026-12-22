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

    expect(KEYS.length).toBe(3701);
    expect(hashes).toEqual({
      en: '5284d359531235b3',
      bg: 'ecd9cf913c87d245',
      zh: 'a8e31521fd9d17af',
      fr: 'c225046e528bb5be',
      de: 'c181eaec5349fd73',
      it: '55873621821d0c29',
      ja: 'ab7afc84f6c21110',
      ko: 'ed15b90e19df6831',
      pl: 'd59a911f24611ef0',
      pt: '85961d4fd93abe42',
      ro: 'e9511d94471fad03',
      ru: 'ee43f7a2cfb4e450',
      es: '53579b6491364be1',
      th: '3640a9f5108e1184',
      vi: 'e1a0aef33d809325',
      ar: '16238309cbecbf03',
      bn: '37bec16609cc0ff0',
      ca: '4ff0a4d26c31ce06',
      cs: 'b079a66206710c66',
      el: '9e2d351116e9fbcc',
      eu: 'a6efc6435a6846d9',
      fa: '67d34918164700db',
      fil: '9b4c885961fdca8a',
      hi: '169eeeb9387e1703',
      hu: 'ad478b456189afbe',
      id: 'e1dcadb4b35cb66e',
      'sr-Latn': '86464deeecbbed7d',
      tr: '9540d33c169cf28e',
      uk: '6f106ea2fbd1172d',
      ur: 'a9c587240917b4b6',
      'zh-Hant': 'e4d20d2bae80a6d1',
    });
  });
});
