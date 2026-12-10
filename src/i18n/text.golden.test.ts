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

    expect(KEYS.length).toBe(3187);
    expect(hashes).toEqual({
      en: '5959b73e73baaf04',
      bg: '5a799f3a029df251',
      zh: 'bbb9b78b78ef977a',
      fr: 'ddf2d91bcd5023d7',
      de: 'a1e25088e60ea7cf',
      it: '4c09644b7f15be53',
      ja: '646cc28f78d71528',
      ko: '30a657e087cce53c',
      pl: '16b9e99e04391483',
      pt: 'a2d63ecd7417914b',
      ro: '93083bc1986a10fe',
      ru: 'eef374809a98d389',
      es: '9341a20a612da584',
      th: 'eb5b0b254bfd2c62',
      vi: '77cfd39c300d1a8c',
      ar: '4c28f402b9c31a4b',
      bn: '748554b8a95ebfd8',
      ca: 'cf91af6b8a037827',
      cs: 'ee2b3aeb0c2f31a5',
      el: '1177e0f0983d21c3',
      eu: '952f246b60069307',
      fa: '6c5eca3b646c58e1',
      fil: 'dc06d3f9e5b6cde9',
      hi: 'a57792190b60e2ec',
      hu: '409e663c1e7a0df7',
      id: 'bc0deceb54433bfa',
      'sr-Latn': '379c087a7377dcc1',
      tr: 'c27e7aebe43d8665',
      uk: '448c4ba871c2caf7',
      ur: 'af809feb890ca5a3',
      'zh-Hant': '0237ba85aa1fea1c',
    });
  });
});
