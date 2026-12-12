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

    expect(KEYS.length).toBe(3189);
    expect(hashes).toEqual({
      en: 'ff899f99834e1132',
      bg: 'fcea774f3aca33f9',
      zh: '93a0dd0313b8b707',
      fr: 'b5b9ea81bec94c91',
      de: 'f2e932c0b3219b2e',
      it: '3a0ffe4cd992a6b3',
      ja: 'fb6d447f5926bed0',
      ko: '4ddf7129b98913c3',
      pl: '30246af21b6bf69e',
      pt: 'a074e2af019eb322',
      ro: '40e265125d949611',
      ru: 'e0becc3ee254da52',
      es: '35b1afb80d9fe924',
      th: '0230de14aecf906e',
      vi: '85757d8730afbf51',
      ar: '8f898689bb721b4e',
      bn: '5c73419c4e82a291',
      ca: 'ead2208a19a1f18e',
      cs: '05e58f28af887ced',
      el: '1462047277cb8cae',
      eu: 'fbc8e2585ffec094',
      fa: '550be71f27fb8dd0',
      fil: '92b5b4ba7228ae42',
      hi: 'd0125bab4b549061',
      hu: '8e4646a5fdff83fc',
      id: 'd6c7b6cde6f43529',
      'sr-Latn': '518c1f2385dbf6ce',
      tr: 'e0027ac317ce9ad0',
      uk: 'f8b1ca1fc086098f',
      ur: '7c8bded9aace3e9f',
      'zh-Hant': '986cd5191f6784d3',
    });
  });
});
