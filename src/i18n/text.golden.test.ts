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

    expect(KEYS.length).toBe(3598);
    expect(hashes).toEqual({
      en: 'b670d372b7603412',
      bg: '64522ced942aa8d3',
      zh: 'c3183fac54886ce4',
      fr: 'beccfe68e6f46c70',
      de: '94e06f72da0eff4e',
      it: '6e59aabca16ff8ff',
      ja: 'c05dc46302c42de4',
      ko: '659736cc27c0b654',
      pl: '24bfab29a8b8ac06',
      pt: 'cdf9b52f072d91ab',
      ro: '2d49fa4f0a17d4e9',
      ru: '8a28e2af06b99a4f',
      es: 'b5992f812f969e46',
      th: '41afb114cf9627b5',
      vi: '199536b768fb204b',
      ar: '3efccf409f9ad3e1',
      bn: '1c19dde3a48dfd48',
      ca: '2720d9e722367206',
      cs: '8f9ca6beafe6c0d0',
      el: '0afe9f923a949a21',
      eu: '76f6557ba8f1003d',
      fa: '9b63286706261f17',
      fil: '6c6a93ee186c10ab',
      hi: '01d91ac541a1b871',
      hu: '1b0634dd805ab076',
      id: '5f1460352d100b8d',
      'sr-Latn': '581e93e172a7d281',
      tr: 'ff3cc0683808413d',
      uk: '9353b524ca76ca40',
      ur: '99231440fdb963f4',
      'zh-Hant': 'daae1be72a782759',
    });
  });
});
