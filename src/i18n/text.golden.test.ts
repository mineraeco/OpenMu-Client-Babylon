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

    expect(KEYS.length).toBe(3497);
    expect(hashes).toEqual({
      en: '196fa1858d7ef725',
      bg: '576154a4ab2d2fe7',
      zh: 'bbe22915556ed9bd',
      fr: '770eb4481ef7a431',
      de: '69494f033c706d45',
      it: 'db863299d6adbd0a',
      ja: '1011e1d4c24f97c7',
      ko: 'd261f2fb80eb7aa5',
      pl: 'a833a6044a185606',
      pt: 'ba398cb7116e9742',
      ro: 'de5bc075c9c53558',
      ru: 'a4b2a249f5be71e6',
      es: '2c94079e8dad9a34',
      th: '3ce3e0482349cc68',
      vi: 'e84eec9c12e1e645',
      ar: '58d3285f965ce43e',
      bn: '2b94c1215feb1180',
      ca: 'b87fd4595c338011',
      cs: '4f844be1e43af43e',
      el: '6c5a1c60aea1593e',
      eu: '9765654c0dd7f3c7',
      fa: '0e39ffe112a42002',
      fil: '39bf7301266fa40f',
      hi: 'd2614b1d98629f14',
      hu: '39af453f12b8d85f',
      id: '574c752c86c52aae',
      'sr-Latn': 'e89070e8f4dc7a6d',
      tr: '4b6cf0c2830b6376',
      uk: '73309b27a4852de4',
      ur: 'a85f96b88a54b1d4',
      'zh-Hant': 'a43f240dbfa61e45',
    });
  });
});
